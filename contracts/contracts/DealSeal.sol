// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract DealSeal {
    enum State { Pending, Accepted, Completed, Disputed, Cancelled }

    struct Deal {
        address party1;
        address party2;
        string terms;
        uint256 stake;
        State state;
        uint256 createdAt;
    }

    Deal[] public deals;
    mapping(address => uint256[]) private myDeals;

    function propose(address counterparty, string calldata terms) external payable returns (uint256) {
        require(msg.value > 0, "Stake required");
        require(counterparty != msg.sender, "Self deal");
        uint256 id = deals.length;
        deals.push(Deal(msg.sender, counterparty, terms, msg.value, State.Pending, block.timestamp));
        myDeals[msg.sender].push(id);
        myDeals[counterparty].push(id);
        return id;
    }

    function accept(uint256 id) external payable {
        Deal storage d = deals[id];
        require(d.party2 == msg.sender, "Not party2");
        require(d.state == State.Pending, "Not pending");
        require(msg.value == d.stake, "Wrong stake");
        d.state = State.Accepted;
    }

    function complete(uint256 id) external {
        Deal storage d = deals[id];
        require(d.state == State.Accepted, "Not accepted");
        require(msg.sender == d.party1 || msg.sender == d.party2, "Not party");
        d.state = State.Completed;
        payable(d.party1).transfer(d.stake);
        payable(d.party2).transfer(d.stake);
    }

    function cancel(uint256 id) external {
        Deal storage d = deals[id];
        require(d.party1 == msg.sender, "Not proposer");
        require(d.state == State.Pending, "Not pending");
        d.state = State.Cancelled;
        payable(msg.sender).transfer(d.stake);
    }

    function getDeal(uint256 id) external view returns (Deal memory) { return deals[id]; }
    function getMyDeals() external view returns (uint256[] memory) { return myDeals[msg.sender]; }
    function totalDeals() external view returns (uint256) { return deals.length; }
}
