---
layout: page
title: Bakingnet
permalink: /bakingnet-about
---

A long-term test network for bakers. It will switch protocols approximately one week before mainnet.
However we reserve the right to restart it if it breaks. Fingers crossed.
For applications testing, you will be best off on shadownet.

| | |
|-------|---------------------|
| Public RPC endpoints | [https://rpc.bakingnet.teztnets.com](https://rpc.bakingnet.teztnets.com/chains/main/chain_id)<br/> |
| Full network name | `TEZOS_BAKINGNET_2026-04-08T20:00:00Z` |
| Tezos docker build | [tezos/tezos:octez-v26.0](https://hub.docker.com/r/tezos/tezos/tags?page=1&ordering=last_updated&name=octez-v26.0) |
| Activated on | 2026-04-08T20:00:00Z |
| Rolling Snapshot | [Bakingnet snapshot](https://snapshots.tzinit.org/bakingnet/rolling) |
| Faucet | [Bakingnet faucet](https://faucet.bakingnet.teztnets.com) |
| Test dApp | [Tezinvaders](https://tezinvaders.xyz/bakingnet) |





### Install the software

⚠️  If you already have an existing Tezos installation, do not forget to backup and delete your `~/.tezos-node` and `~/.tezos-client`.



#### Alternative: Use docker

To join Bakingnet with docker, open a shell in the container:

```
docker run -it --entrypoint=/bin/sh tezos/tezos:octez-v26.0
```


#### Alternative: Build the software

⚠️  If this is your first time installing Tezos, you may need to [install a few dependencies](https://tezos.gitlab.io/introduction/howtoget.html#setting-up-the-development-environment-from-scratch).

```
cd
git clone git@gitlab.com:tezos/tezos.git
cd tezos
git checkout octez-v26.0
opam init # if this is your first time using OPAM
make build-deps
eval $(opam env)
make
export PATH=$HOME/tezos:$PATH
```

### Join the Bakingnet network

Run the following commands:

```
octez-node config init --network https://teztnets.com/bakingnet

```


### Recover from a snapshot

```
wget -O snapshot_file https://snapshots.tzinit.org/bakingnet/rolling
octez-node snapshot import snapshot_file
```


### Run the node

Use the following command:

```
octez-node run --rpc-addr 127.0.0.1:8732
```




### Data Availability Layer

This network is running [Data Availability Layer](https://tezos.gitlab.io/shell/dal.html) nodes.


The DAL nodes are accessible with the following endpoints:

| | RPC | P2P Endpoint |
|------------|---------|--------------|
| DAL Bootstrap | [Link](https://dal-bootstrap-rpc.bakingnet.teztnets.com/p2p/gossipsub/scores) | `dal.bakingnet.teztnets.com:11732` |
| DAL Teztnets Attester | [Link](https://dal-attester-rpc.bakingnet.teztnets.com/p2p/gossipsub/scores) | `dal1.bakingnet.teztnets.com:11732` |


For more info, read this [blog post from Nomadic Labs](https://research-development.nomadic-labs.com/data-availability-layer-tezos.html).



### Bake on the Bakingnet network

To improve reliability of the chain, you can take part in the consensus by becoming a baker. In that case, you will need some test tokens from the [faucet](https://faucet.bakingnet.teztnets.com).

If you are not a bootstrap baker, you need to register your key as a delegate using your alias or `pkh`. For instance:
```bash=2
octez-client register key mykey as delegate
```

On a modern Tezos network, you will need to stake to declare your security bond.  You will need to have access to at least 6000tz of stake to get baking rights. For instance:
```
octez-client stake <amount> for mykey
```

Ideally you should run a DAL node.
```
octez-dal-node config init
octez-dal-node run
```

You may now launch the baker process (connecting to the DAL node).
```bash=3
octez-baker run with local node ~/.tezos-node mykey --liquidity-baking-toggle-vote pass --dal-node http://localhost:10732
```

You may run the accuser as well:
```bash=3
octez-accuser run
```

Note that you need a minimum amount of tez to get baking rights. If you are not a bootstrap baker, it will take you several cycles to start baking.

> 💡 Now that you are baking, you are responsible for the network health. Please ensure that the baking processes will keep running in the background. You may want to use screen, tmux, nohup or systemd. Also make sure that the baking processes will restart when your machine restarts.


