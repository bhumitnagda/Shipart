// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

/// @title Shipart SupplyChain
/// @notice Tracks custody of physical products from Manufacturer -> Distributor -> Retailer -> Sold.
///         Heavy metadata lives on IPFS; only its CID is stored here. Each item carries a
///         one-time secret (printed under a scratch-off) whose hash is stored at registration
///         and must be revealed by the Retailer to mark the item Sold.
contract SupplyChain is AccessControl {
    bytes32 public constant MANUFACTURER_ROLE = keccak256("MANUFACTURER_ROLE");
    bytes32 public constant DISTRIBUTOR_ROLE = keccak256("DISTRIBUTOR_ROLE");
    bytes32 public constant RETAILER_ROLE = keccak256("RETAILER_ROLE");

    enum Status {
        Manufactured,
        WithDistributor,
        WithRetailer,
        Sold
    }

    struct Product {
        uint256 id;
        address manufacturer;
        address currentOwner;
        Status status;
        string metadataCID;
        bytes32 secretHash;
        uint64 createdAt;
        uint64 soldAt;
    }

    struct Checkpoint {
        address actor;
        Status status;
        uint64 timestamp;
        string note;
    }

    uint256 public productCount;
    mapping(uint256 => Product) private _products;
    mapping(uint256 => Checkpoint[]) private _history;

    event ProductRegistered(uint256 indexed id, address indexed manufacturer, string metadataCID);
    event CustodyTransferred(uint256 indexed id, address indexed from, address indexed to, Status status, string note);
    event ProductSold(uint256 indexed id, address indexed retailer, uint64 soldAt);

    error ProductNotFound(uint256 id);
    error NotOwner(uint256 id, address caller);
    error InvalidNextRole(uint256 id, address to);
    error BadSecret(uint256 id);
    error AlreadySold(uint256 id);
    error InvalidStatus(uint256 id, Status status);
    error EmptyCID();

    constructor(address admin) {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    modifier exists(uint256 id) {
        if (id == 0 || id > productCount) revert ProductNotFound(id);
        _;
    }

    modifier onlyOwnerOf(uint256 id) {
        if (_products[id].currentOwner != msg.sender) revert NotOwner(id, msg.sender);
        _;
    }

    // ---------------------------------------------------------------- writes

    /// @notice Manufacturer registers a new product.
    /// @param metadataCID IPFS CID of the metadata JSON (name, batch, image, certificate).
    /// @param secretHash keccak256 of the scratch-off secret printed on the item.
    function registerProduct(string calldata metadataCID, bytes32 secretHash)
        external
        onlyRole(MANUFACTURER_ROLE)
        returns (uint256 id)
    {
        if (bytes(metadataCID).length == 0) revert EmptyCID();
        id = ++productCount;
        uint64 nowTs = uint64(block.timestamp);
        _products[id] = Product({
            id: id,
            manufacturer: msg.sender,
            currentOwner: msg.sender,
            status: Status.Manufactured,
            metadataCID: metadataCID,
            secretHash: secretHash,
            createdAt: nowTs,
            soldAt: 0
        });
        _history[id].push(Checkpoint(msg.sender, Status.Manufactured, nowTs, "Manufactured"));
        emit ProductRegistered(id, msg.sender, metadataCID);
    }

    /// @notice Current owner hands the product to the next role in the chain.
    ///         Manufacturer -> Distributor, Distributor -> Retailer.
    function transferCustody(uint256 id, address to, string calldata note)
        external
        exists(id)
        onlyOwnerOf(id)
    {
        Product storage p = _products[id];
        Status next;
        if (p.status == Status.Manufactured) {
            if (!hasRole(DISTRIBUTOR_ROLE, to)) revert InvalidNextRole(id, to);
            next = Status.WithDistributor;
        } else if (p.status == Status.WithDistributor) {
            if (!hasRole(RETAILER_ROLE, to)) revert InvalidNextRole(id, to);
            next = Status.WithRetailer;
        } else {
            revert InvalidStatus(id, p.status);
        }
        p.currentOwner = to;
        p.status = next;
        _history[id].push(Checkpoint(to, next, uint64(block.timestamp), note));
        emit CustodyTransferred(id, msg.sender, to, next, note);
    }

    /// @notice Retailer marks the item sold by revealing the scratch-off secret.
    function sellProduct(uint256 id, string calldata secret)
        external
        exists(id)
        onlyRole(RETAILER_ROLE)
        onlyOwnerOf(id)
    {
        Product storage p = _products[id];
        if (p.status == Status.Sold) revert AlreadySold(id);
        if (p.status != Status.WithRetailer) revert InvalidStatus(id, p.status);
        if (keccak256(bytes(secret)) != p.secretHash) revert BadSecret(id);
        uint64 nowTs = uint64(block.timestamp);
        p.status = Status.Sold;
        p.soldAt = nowTs;
        _history[id].push(Checkpoint(msg.sender, Status.Sold, nowTs, "Sold to customer"));
        emit ProductSold(id, msg.sender, nowTs);
    }

    // ----------------------------------------------------------------- reads

    function getProduct(uint256 id) external view exists(id) returns (Product memory) {
        return _products[id];
    }

    function getHistory(uint256 id) external view exists(id) returns (Checkpoint[] memory) {
        return _history[id];
    }

    /// @notice Public verification used by the QR scan page. Never reverts.
    function verify(uint256 id) external view returns (bool found, Status status, bool sold, uint64 soldAt) {
        if (id == 0 || id > productCount) return (false, Status.Manufactured, false, 0);
        Product storage p = _products[id];
        return (true, p.status, p.status == Status.Sold, p.soldAt);
    }

    /// @notice Lets a buyer check a secret off-chain (free call) before purchase completes.
    function checkSecret(uint256 id, string calldata secret) external view exists(id) returns (bool) {
        return keccak256(bytes(secret)) == _products[id].secretHash;
    }
}
