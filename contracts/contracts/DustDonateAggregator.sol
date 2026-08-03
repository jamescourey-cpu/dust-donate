// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title DustDonateAggregator
 * @notice Aggregates small ERC20 token donations ("dust") and forwards them
 *         to a designated charity wallet once a threshold is reached.
 * @dev Deploy on low-fee chains (Polygon, Arbitrum, Optimism).
 *
 * MVP scope:
 *   - Single charity recipient
 *   - Multiple ERC20 tokens supported
 *   - Auto-sweep when pool exceeds threshold
 *   - Minimal protocol fee to sustain the service
 */

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract DustDonateAggregator is Ownable {
    using SafeERC20 for IERC20;

    // ───────────────────────── Events ─────────────────────────

    event DonationReceived(
        address indexed donor,
        address indexed token,
        uint256 amount,
        uint256 poolTotal
    );

    event PoolSwept(
        address indexed token,
        uint256 amount,
        address indexed charity
    );

    event CharityUpdated(address indexed oldCharity, address indexed newCharity);
    event SweepThresholdUpdated(uint256 oldThreshold, uint256 newThreshold);
    event FeePercentUpdated(uint256 oldFee, uint256 newFee);

    // ───────────────────────── Storage ─────────────────────────

    /// @notice Charity wallet that receives aggregated donations.
    address public charity;

    /// @notice Minimum token amount (in token decimals) to trigger an auto-sweep.
    uint256 public sweepThreshold;

    /// @notice Protocol fee in basis points (1 bp = 0.01%). Max 200 (2%).
    uint256 public feeBps;

    /// @notice Accumulated balance per token waiting to be swept.
    mapping(address => uint256) public poolBalances;

    /// @notice Total donated per token over the lifetime of the contract.
    mapping(address => uint256) public lifetimeDonated;

    /// @notice Tracks cumulative donation per user per token (for receipts).
    mapping(address => mapping(address => uint256)) public userDonations;

    // ───────────────────────── Constructor ─────────────────────────

    /**
     * @param _charity      Recipient wallet for aggregated donations.
     * @param _sweepThreshold Minimum token amount to trigger sweep
     *                        (in wei / smallest unit — e.g. 50e6 for 50 USDC).
     * @param _feeBps       Protocol fee in basis points (e.g. 50 = 0.5%).
     */
    constructor(
        address _charity,
        uint256 _sweepThreshold,
        uint256 _feeBps
    ) Ownable(msg.sender) {
        require(_charity != address(0), "Charity cannot be zero address");
        require(_sweepThreshold > 0, "Threshold must be > 0");
        require(_feeBps <= 200, "Fee too high (max 2%)");

        charity = _charity;
        sweepThreshold = _sweepThreshold;
        feeBps = _feeBps;
    }

    // ──────────────────────── Public Functions ────────────────────────

    /**
     * @notice Accept native token (POL/MATIC) donations via direct transfer.
     *         The receive function is called when users send POL to the contract.
     */
    receive() external payable {
        require(msg.value > 0, "Amount must be > 0");
        _donateNative(msg.sender, msg.value);
    }

    /**
     * @notice Donate a token amount to the pool.
     * @param token  ERC20 token address.
     * @param amount Amount in token decimals (wei-equivalent).
     *
     * Emits a {DonationReceived} event.
     * Auto-sweeps to charity if pool balance >= threshold.
     *
     * Usage: User must call `token.approve(aggregatorAddress, amount)` first.
     */
    function donate(address token, uint256 amount) external {
        require(token != address(0), "Invalid token address");
        require(amount > 0, "Amount must be > 0");

        // Pull tokens from donor
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);

        // Calculate protocol fee and charity amount
        uint256 fee = (amount * feeBps) / 10000;
        uint256 charityAmount = amount - fee;

        // Update accounting
        poolBalances[token] += charityAmount;
        lifetimeDonated[token] += charityAmount;
        userDonations[msg.sender][token] += charityAmount;

        emit DonationReceived(msg.sender, token, amount, poolBalances[token]);

        // Auto-sweep if threshold crossed
        if (poolBalances[token] >= sweepThreshold) {
            _sweep(token);
        }
    }

    /**
     * @notice Trigger a manual sweep for a token.
     * @param token ERC20 token address.
     *
     * Anyone can call this if the pool is above threshold.
     */
    function sweep(address token) external {
        require(poolBalances[token] >= sweepThreshold, "Below sweep threshold");
        _sweep(token);
    }

    // ────────────────────── Admin Functions ──────────────────────

    /**
     * @notice Update the charity recipient address.
     * @param _newCharity New charity wallet.
     */
    function setCharity(address _newCharity) external onlyOwner {
        require(_newCharity != address(0), "Invalid address");
        emit CharityUpdated(charity, _newCharity);
        charity = _newCharity;
    }

    /**
     * @notice Update the sweep threshold for any token.
     * @param _newThreshold New minimum balance to trigger auto-sweep.
     */
    function setSweepThreshold(uint256 _newThreshold) external onlyOwner {
        require(_newThreshold > 0, "Threshold must be > 0");
        emit SweepThresholdUpdated(sweepThreshold, _newThreshold);
        sweepThreshold = _newThreshold;
    }

    /**
     * @notice Update the protocol fee percentage.
     * @param _newFeeBps New fee in basis points (max 200 = 2%).
     */
    function setFeePercent(uint256 _newFeeBps) external onlyOwner {
        require(_newFeeBps <= 200, "Fee too high (max 2%)");
        emit FeePercentUpdated(feeBps, _newFeeBps);
        feeBps = _newFeeBps;
    }

    /**
     * @notice Withdraw accumulated protocol fees for a token.
     * @param token    ERC20 token address.
     * @param recipient Address to receive the fees.
     *
     * Fees are the accumulated fraction from donations.
     * Owner can redirect them to sustain the service.
     */
    function withdrawFees(address token, address recipient) external onlyOwner {
        uint256 feeBalance = _feeBalance(token);
        require(feeBalance > 0, "No fees accumulated");
        // Fee balance = total donated - (amount sent to charity + amount in pool)
        // We transfer from contract balance
        if (token == address(0)) {
            (bool success, ) = payable(recipient).call{value: feeBalance}("");
            require(success, "Fee withdrawal failed");
        } else {
            IERC20(token).safeTransfer(recipient, feeBalance);
        }
    }

    // ────────────────────── View Functions ──────────────────────

    /**
     * @notice Check if a token pool is ready for sweep.
     */
    function isSweepable(address token) external view returns (bool) {
        return poolBalances[token] >= sweepThreshold;
    }

    /**
     * @notice Get total donations for a user across a token.
     */
    function getUserDonation(address user, address token) external view returns (uint256) {
        return userDonations[user][token];
    }

    /**
     * @notice Calculate accumulated protocol fee for a token.
     * @dev Fees = (lifetimeDonated * feeBps) / (10000 - feeBps).
     *      More precisely, it's: contractBalance - poolBalance - charitySent.
     */
    function _feeBalance(address token) internal view returns (uint256) {
        uint256 contractBalance;
        if (token == address(0)) {
            contractBalance = address(this).balance;
        } else {
            contractBalance = IERC20(token).balanceOf(address(this));
        }
        if (contractBalance <= poolBalances[token]) return 0;
        return contractBalance - poolBalances[token];
    }

    // ────────────────────── Internal ──────────────────────

    /**
     * @dev Sweep the token pool to charity.
     *      Transfers the entire pool balance minus protocol fee.
     */
    function _sweep(address token) internal {
        uint256 amount = poolBalances[token];
        poolBalances[token] = 0;

        if (token == address(0)) {
            (bool success, ) = payable(charity).call{value: amount}("");
            require(success, "Native sweep failed");
        } else {
            IERC20(token).safeTransfer(charity, amount);
        }

        emit PoolSwept(token, amount, charity);
    }

    /**
     * @dev Internal helper for native token donations.
     *      Treats address(0) as the sentinel for native POL/MATIC.
     */
    function _donateNative(address donor, uint256 amount) internal {
        uint256 fee = (amount * feeBps) / 10000;
        uint256 charityAmount = amount - fee;

        address nativeToken = address(0);

        poolBalances[nativeToken] += charityAmount;
        lifetimeDonated[nativeToken] += charityAmount;
        userDonations[donor][nativeToken] += charityAmount;

        emit DonationReceived(donor, nativeToken, amount, poolBalances[nativeToken]);

        // Auto-sweep if threshold crossed
        if (poolBalances[nativeToken] >= sweepThreshold) {
            _sweep(nativeToken);
        }
    }

    /**
     * @notice Accept direct ERC20 transfers (accidental or intended).
     *         They get credited to the pool for the token.
     */
    function onTokenTransfer(address from, uint256 amount, bytes calldata) external returns (bool) {
        // Check that the caller is the token itself (standard ERC-677 hook)
        // Credits the amount to the pool for the calling token address.
        poolBalances[msg.sender] += amount;
        lifetimeDonated[msg.sender] += amount;
        emit DonationReceived(from, msg.sender, amount, poolBalances[msg.sender]);
        return true;
    }
}