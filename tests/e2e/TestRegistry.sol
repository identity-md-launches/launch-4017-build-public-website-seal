// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// Test fixture for the site's browser checks. It is NOT the Seal registry. Never deploy it.
contract TestRegistry {
    struct Entry { bytes32 hash; address creator; uint64 sealedAt; string label; }

    event Sealed(uint256 indexed id, address indexed creator, bytes32 indexed hash, uint64 sealedAt, string label);

    bytes32 private immutable version;
    Entry[] private entries;
    mapping(bytes32 => uint256) public sealIdByHash;

    constructor(bytes32 version_) { version = version_; }

    function computeHash(bytes32 inputHash, bytes32 outputHash, address creator) public view returns (bytes32) {
        return keccak256(abi.encode(version, inputHash, outputHash, creator));
    }

    function seal(bytes32 inputHash, bytes32 outputHash, string calldata label) external returns (uint256 id) {
        bytes32 hash = computeHash(inputHash, outputHash, msg.sender);
        require(sealIdByHash[hash] == 0, "already sealed");
        entries.push(Entry(hash, msg.sender, uint64(block.timestamp), label));
        id = entries.length;
        sealIdByHash[hash] = id;
        emit Sealed(id, msg.sender, hash, uint64(block.timestamp), label);
    }

    function sealCount() external view returns (uint256) { return entries.length; }

    function getSeal(uint256 id) external view returns (bytes32, address, uint64, string memory) {
        Entry storage e = entries[id - 1];
        return (e.hash, e.creator, e.sealedAt, e.label);
    }
}
