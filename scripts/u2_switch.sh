

[ -z "$1" ] && echo "usage: $0 network"

NETWORK="$1"
PROTO=PtUSHuaiA2pg9vB3Lruk6qkuvu55J41qxECxUuNRXj3HDFmykQy
KEY=qdictator
FAUCET=farrah
ENDPOINT="https://rpc.${NETWORK}.teztnets.com"

~/tezos/tezos/octez-client -E ${ENDPOINT} transfer 2 from ${FAUCET} to $KEY --burn-cap 0.06425
sleep 5
~/tezos/tezos/octez-client -E ${ENDPOINT} transfer 1 from ${KEY} to $FAUCET --burn-cap 0.06425
sleep 5

echo "To switch $NETWORK to $PROTO use:"
echo "octez-client -E ${ENDPOINT} submit proposals for $KEY $PROTO --force"
#octez-client -E ${ENDPOINT} submit proposals for $KEY $PROTO --force
