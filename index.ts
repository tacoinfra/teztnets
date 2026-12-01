import * as pulumi from "@pulumi/pulumi";
import * as gcp from "@pulumi/gcp";
import * as k8s from "@pulumi/kubernetes";

import * as blake2b from "blake2b";
import * as bs58check from "bs58check";

import deployStatusPage from "./tezos/statusPage";
import deployMetricsPage from "./tezos/metricsPage";
import { TezosChain } from "./tezos/chain";
import { TezosNodes } from "./tezos/nodes";
import { TezosFaucet } from "./tezos/faucet";
import getPublicKeyFromPrivateKey from "./tezos/keys";

const cfg = new pulumi.Config();
const faucetPrivateKey = cfg.requireSecret("faucet-private-key");
const faucetRecaptchaSiteKey = cfg.requireSecret("faucet-recaptcha-site-key");
const faucetRecaptchaSecretKey = cfg.requireSecret(
  "faucet-recaptcha-secret-key",
);
const private_teztnets_baking_key = cfg.requireSecret("tf-teztnets-baking-key");

const stackname = cfg.require("infra_stack");
const stackRef = new pulumi.StackReference(stackname);

const kubeconfig = stackRef.requireOutput("kubeconfig");

const provider = new k8s.Provider("do-k8s-provider", {
  kubeconfig,
});

const periodicCategory = "Periodic/Internal Teztnets";
const protocolCategory = "Protocol Teztnets";
const featureCategory = "Feature Teztnets";
const otherCategory = "Other Teztnets";
const longCategory = "Long-running Teztnets";
//const deprecatedCategory = "Deprecated Teztnets"

// Create a GCP resource (Storage Bucket) for Bootstrap Smart Contracts
const activationBucket = new gcp.storage.Bucket(
  "testnets-global-activation-bucket",
  {
    location: "US", // You can choose the appropriate location
    uniformBucketLevelAccess: true,
    storageClass: "STANDARD",
  },
);

// Set the bucket to be publicly readable
new gcp.storage.BucketIAMMember("publicRead", {
  bucket: activationBucket.name,
  role: "roles/storage.objectViewer",
  member: "allUsers",
});

// Define another domain name and a suitable name for the managed zone
const domainNameCom = "teztnets.com";
const managedZoneNameCom = "teztnetscom-zone";

// Create a managed DNS zone
const dnsZoneCom = new gcp.dns.ManagedZone(managedZoneNameCom, {
  name: managedZoneNameCom,
  dnsName: domainNameCom + ".",
  description: "Managed zone for " + domainNameCom,
});

// GitHub Pages IP addresses

// Create A records for each GitHub Pages IP
new gcp.dns.RecordSet("teztnetsComSiteRecord", {
  name: domainNameCom + ".",
  managedZone: dnsZoneCom.name,
  type: "A",
  ttl: 300,
  rrdatas: [
    "185.199.108.153",
    "185.199.109.153",
    "185.199.110.153",
    "185.199.111.153",
  ],
});

// Weeklynet - restarts Wednesdays
const weeklynet_chain = new TezosChain(
  {
    category: periodicCategory,
    humanName: "Weeklynet",
    description:
      "A testnet that restarts every Wednesday launched from tezos/tezos master branch. It runs Next for 4 cycles then upgrades to proto Alpha.",
    schedule: "0 0 * * WED",
    activationBucket: activationBucket,
    bootstrapContracts: [
      // "exchanger.json",
      // "evm_bridge.json",
    ],
    helmValuesFile: "networks/weeklynet/values.yaml",
    bakingPrivateKey: private_teztnets_baking_key,
    // chartPath: "networks/weeklynet/tezos-k8s", // point to a submodule, to run unreleased tezos-k8s code
    chartRepoVersion: "8.0.3", // point to a release of tezos-k8s. This should be the default state.
    bootstrapPeers: ["weeklynet.tzinit.org"],
    hideDapp: true,
    //    alias: "weeklynet",
  },
  provider,
);
new TezosFaucet(
  weeklynet_chain.name,
  {
    humanName: "Weeklynet",
    namespace: weeklynet_chain.namespace,
    helmValuesFile: "networks/weeklynet/faucet_values.yaml",
    faucetPrivateKey: faucetPrivateKey,
    faucetRecaptchaSiteKey: faucetRecaptchaSiteKey,
    faucetRecaptchaSecretKey: faucetRecaptchaSecretKey,
    chartRepoVersion: "8.0.2",
  },
  provider,
);

// Snet - for Kevin
const snet_chain = new TezosChain(
  {
    category: longCategory,
    humanName: "Snet",
    description:
      "A longer-term test network for stez testing.",
    activationBucket: activationBucket,
    helmValuesFile: "networks/snet/values.yaml",
    bakingPrivateKey: private_teztnets_baking_key,
    bootstrapPeers: [],
    rpcUrls: [],
    indexers: [],
    chartRepoVersion: "8.0.3",
    networkStakes: true,
    hideSnapshot: true,
    hideDapp: true,
    hideFaucet: true,
    // rpcBlockDangerous: true, // block /config* and /network* RPC endpoints
  },
  provider,
);
/*
new TezosFaucet(
  snet_chain.name,
  {
    namespace: snet_chain.namespace,
    humanName: "Snet",
    helmValuesFile: "networks/snet/faucet_values.yaml",
    faucetPrivateKey: faucetPrivateKey,
    faucetRecaptchaSiteKey: faucetRecaptchaSiteKey,
    faucetRecaptchaSecretKey: faucetRecaptchaSecretKey,
    chartRepoVersion: "8.0.2",
  },
  provider,
);
*/
// Baking Test

const bakingnet_chain = new TezosChain(
  {
    category: longCategory,
    humanName: "Bakingnet",
    description:
      "A long-term test network for bakers. It will switch protocols approximately one week before mainnet.\nHowever we reserve the right to restart it if it breaks. Fingers crossed.\nFor applications testing, you will be best off on shadownet.",
    activationBucket: activationBucket,
    helmValuesFile: "networks/bakingnet/values.yaml",
    bakingPrivateKey: private_teztnets_baking_key,
    bootstrapPeers: ["bakingnet.tzinit.org"],
    rpcUrls: [],
    indexers: [],
    chartRepoVersion: "8.0.3",
    networkStakes: true,
    // rpcBlockDangerous: true, // block /config* and /network* RPC endpoints
  },
  provider,
);

new TezosFaucet(
  bakingnet_chain.name,
  {
    namespace: bakingnet_chain.namespace,
    humanName: "Bakingnet",
    helmValuesFile: "networks/bakingnet/faucet_values.yaml",
    faucetPrivateKey: faucetPrivateKey,
    faucetRecaptchaSiteKey: faucetRecaptchaSiteKey,
    faucetRecaptchaSecretKey: faucetRecaptchaSecretKey,
    chartRepoVersion: "8.0.2",
  },
  provider,
);

// Ushuaia
//

const ushuaianet_chain = new TezosChain(
  {
    category: protocolCategory,
    humanName: "Ushuaianet",
    description: "Test Chain for Ushuaia protocol proposal",
    activationBucket: activationBucket,
    helmValuesFile: "networks/ushuaianet/values.yaml",
    bakingPrivateKey: private_teztnets_baking_key,
    bootstrapPeers: ["ushuaianet.tzinit.org"],
    rpcUrls: [],
    indexers: [],
    chartRepoVersion: "8.0.3",
    networkStakes: true,
    alias: "currentnet", // Add alias
  },
  provider,
);

new TezosFaucet(
  ushuaianet_chain.name,
  {
    namespace: ushuaianet_chain.namespace,
    humanName: "Ushuaianet",
    helmValuesFile: "networks/ushuaianet/faucet_values.yaml",
    faucetPrivateKey: faucetPrivateKey,
    faucetRecaptchaSiteKey: faucetRecaptchaSiteKey,
    faucetRecaptchaSecretKey: faucetRecaptchaSecretKey,
    chartRepoVersion: "8.0.2",
    alias: "currentnet", // Add alias
  },
  provider,
);

// END of U

// Ushuaia2
//
const ushuaia2net_chain = new TezosChain(
  {
    category: protocolCategory,
    humanName: "Ushuaia2net",
    description: "Temporary Test Chain for Ushuaia2",
    activationBucket: activationBucket,
    helmValuesFile: "networks/ushuaia2net/values.yaml",
    bakingPrivateKey: private_teztnets_baking_key,
    bootstrapPeers: ["ushuaia2net.tzinit.org"],
    rpcUrls: [],
    indexers: [],
    chartRepoVersion: "8.0.3",
    networkStakes: true,
    hideSnapshot: true,
    hideDapp: true,
//    alias: "currentnet", // Add alias
  },
  provider,
);
new TezosFaucet(
  ushuaia2net_chain.name,
  {
    namespace: ushuaia2net_chain.namespace,
    humanName: "Ushuaia2net",
    helmValuesFile: "networks/ushuaia2net/faucet_values.yaml",
    faucetPrivateKey: faucetPrivateKey,
    faucetRecaptchaSiteKey: faucetRecaptchaSiteKey,
    faucetRecaptchaSecretKey: faucetRecaptchaSecretKey,
    chartRepoVersion: "8.0.2",
//    alias: "currentnet", // Add alias
  },
  provider,
);
// END of U2

// GNET
//
/*
const gnet_chain = new TezosChain(
  {
    category: protocolCategory,
    humanName: "Gnet",
    description: "Test Chain for a quick governance test",
    activationBucket: activationBucket,
    helmValuesFile: "networks/gnet/values.yaml",
    bakingPrivateKey: private_teztnets_baking_key,
    bootstrapPeers: [],
    rpcUrls: [],
    indexers: [],
    chartRepoVersion: "8.0.3",
    networkStakes: true,
  },
  provider,
);
*/
// END of GNET

// Nextnet test network - use pre-protocol proposal
//
/*
const nextnet_chain = new TezosChain(
  {
    category: deprecatedCategory,
    humanName: "Nextnet-U-20260320",
    description: "Test Chain for Next (U) protocol",
    activationBucket: activationBucket,
    helmValuesFile: "networks/nextnet-u-20260320/values.yaml",
    bakingPrivateKey: private_teztnets_baking_key,
    bootstrapPeers: [],
    rpcUrls: [],
    indexers: [],
    chartRepoVersion: "8.0.3",
    networkStakes: true,
    alias: "nextnet", // Add alias for Nextnet
    snapOver: "nextnet", // Add alias for Nextnet
  },
  provider
)

new TezosFaucet(
  nextnet_chain.name,
  {
    namespace: nextnet_chain.namespace,
    humanName: "Nextnet-U-20260320",
    helmValuesFile: "networks/nextnet-u-20260320/faucet_values.yaml",
    faucetPrivateKey: faucetPrivateKey,
    faucetRecaptchaSiteKey: faucetRecaptchaSiteKey,
    faucetRecaptchaSecretKey: faucetRecaptchaSecretKey,
    chartRepoVersion: "8.0.2",
    alias: "nextnet", // Add alias for Nextnet
  },
  provider
)
*/
// END of Nextnet

// Shadownet testing
//
const shadownet_chain = new TezosChain(
  {
    category: longCategory,
    humanName: "Shadownet",
    description:
      "A long-term test network for Tezos. It shadows mainnet. We will treat it as near production, switching it over to the next protocol shortly after mainnet.\nWe prefer that you don't test bakers on this network - please use bakingnet or one of the protocol networks.",
    activationBucket: activationBucket,
    helmValuesFile: "networks/shadownet/values.yaml",
    bakingPrivateKey: private_teztnets_baking_key,
    bootstrapPeers: ["shadownet.tzinit.org"],
    rpcUrls: [],
    indexers: [],
    chartRepoVersion: "8.0.3",
    networkStakes: true,
  },
  provider,
);

new TezosFaucet(
  shadownet_chain.name,
  {
    namespace: shadownet_chain.namespace,
    humanName: "Shadownet",
    helmValuesFile: "networks/shadownet/faucet_values.yaml",
    faucetPrivateKey: faucetPrivateKey,
    faucetRecaptchaSiteKey: faucetRecaptchaSiteKey,
    faucetRecaptchaSecretKey: faucetRecaptchaSecretKey,
    chartRepoVersion: "8.0.2",
  },
  provider,
);

// End of Shadownet

function getNetworks(chains: TezosChain[]): object {
  const networks: { [name: string]: object } = {};

  chains.forEach(function (chain) {
    const bootstrapPeers: string[] = Object.assign(
      [],
      chain.params.bootstrapPeers,
    ); // clone
    bootstrapPeers.splice(0, 0, `${chain.name}.${domainNameCom}`);

    // genesis_pubkey is the public key associated with the $TEZOS_OXHEAD_BAKING_KEY private key in github secrets
    let genesisPubkey = getPublicKeyFromPrivateKey(
      chain.params.bakingPrivateKey,
    );
    const network = Object.assign(
      {},
      chain.tezosHelmValues["node_config_network"],
    ); // clone
    network["sandboxed_chain_name"] = "SANDBOXED_TEZOS";
    network["default_bootstrap_peers"] = bootstrapPeers;
    network["genesis_parameters"] = {
      values: {
        genesis_pubkey: genesisPubkey,
      },
    };
    if ("activation_account_name" in network) {
      delete network["activation_account_name"];
    }
    if ("genesis" in network && "block" in network["genesis"] === false) {
      // If block hash not passed, use tezos-k8s convention:
      // deterministically derive it from chain name.
      var input = Buffer.from(network["chain_name"]);
      var gbk = blake2b(32).update(input).digest("hex");
      var bytes = Buffer.from("0134" + gbk, "hex");
      network["genesis"]["block"] = bs58check.encode(bytes);
    }
    if ("dal_config" in network) {
      network["dal_config"]["bootstrap_peers"] = [
        `dal.${chain.name}.${domainNameCom}:11732`,
        `${chain.name}.bootstrap.dal.nomadic-labs.com:11732`,
      ];
    }

    networks[chain.name] = network;
  });

  return networks;
}

// Define the network info interface
interface NetworkInfo {
  chain_name: any;
  network_url: string;
  human_name: string;
  description: string;
  docker_build: string;
  git_ref: any;
  faucet_url: string;
  faucet: boolean;
  snapshot_url: string;
  dapp_url: string;
  snapshot: boolean;
  category: string;
  rpc_url: string;
  rollup_urls: any;
  evm_proxy_urls: any;
  rpc_urls: any;
  masked_from_main_page: boolean;
  indexers: any[];
  network_stakes: boolean;
  aliasOf?: string;
  dal_nodes?: any;
}

function getTeztnets(chains: TezosChain[]): object {
  const teztnets: { [name: string]: NetworkInfo } = {};

  chains.forEach(function (chain) {

    // Create the base network information
    const networkInfo: NetworkInfo = {
      chain_name: chain.tezosHelmValues["node_config_network"]["chain_name"],
      network_url: `https://${domainNameCom}/${chain.name}`,
      human_name: chain.params.humanName,
      description: chain.params.description,
      docker_build: chain.getDockerBuild(),
      git_ref: chain.getGitRef(),
      faucet: !chain.params.hideFaucet,
      faucet_url: chain.params.hideFaucet ? '' : `https://faucet.${chain.name}.${domainNameCom}`,
      snapshot: !chain.params.hideSnapshot,
      snapshot_url: chain.params.hideSnapshot ? '': `https://snapshots.tzinit.org/${chain.snap}/rolling`,
      dapp_url: chain.params.hideDapp ? '': `https://tezinvaders.xyz/${chain.snap}`,
      category: chain.params.category,
      rpc_url: chain.getRpcUrl(),
      rollup_urls: chain.getRollupUrls(),
      evm_proxy_urls: chain.getEvmProxyUrls(),
      rpc_urls: chain.getRpcUrls(),
      masked_from_main_page: false,
      indexers: chain.params.indexers || [],
      network_stakes: chain.params.networkStakes || false,
    };

    // Add DAL nodes if present
    if (Object.keys(chain.dalNodes).length > 0) {
      (networkInfo as any)["dal_nodes"] = chain.dalNodes;
    }

    // Add the network to teztnets
    teztnets[chain.name] = networkInfo;

    // If an alias is defined, create an alias entry that points to the same network
    if (chain.params.alias) {
      // Create a copy of the network info for the alias
      const aliasNetworkInfo: NetworkInfo = { ...networkInfo };

      // Update URLs to use the alias domain
      aliasNetworkInfo.faucet_url = `https://faucet.${chain.params.alias}.${domainNameCom}`;
      aliasNetworkInfo.rpc_url = `https://rpc.${chain.params.alias}.${domainNameCom}`;

      // Mark as an alias
      aliasNetworkInfo.aliasOf = chain.name;

      // Add the network alias to teztnets
      teztnets[chain.params.alias] = aliasNetworkInfo;
    }
  });

  return teztnets;
}

export const networks = {
  ...getNetworks([ushuaianet_chain]),
  ...getNetworks([ushuaia2net_chain]),
  ...getNetworks([bakingnet_chain]),
  ...getNetworks([snet_chain]),
  ...getNetworks([weeklynet_chain]),
  ...getNetworks([shadownet_chain]),
//  ...getNetworks([gnet_chain]),
};

// We also add mainnet to the teztnets metadata.
// Some systems rely on this to provide lists of third-party RPC services
// to their users. For example, umami wallet.
const mainnetMetadata = {
  category: "Long-running Teztnets",
  chain_name: "TEZOS_MAINNET",
  description: "Tezos Mainnet",
  docker_build: `tezos/tezos:latest`,
  git_ref: "latest-release",
  human_name: "Mainnet",
  indexers: [
    {
      name: "TzKT",
      url: "https://tzkt.io",
    },
  ],
  masked_from_main_page: true,
  rpc_url: `https://rpc.tzbeta.net`,
  rpc_urls: [`https://rpc.tzbeta.net`],
};

export const teztnets = {
  ...getTeztnets([ushuaianet_chain]),
 ...getTeztnets([ushuaia2net_chain]),
  ...getTeztnets([bakingnet_chain]),
  ...getTeztnets([snet_chain]),
  ...getTeztnets([weeklynet_chain]),
  ...getTeztnets([shadownet_chain]),
//  ...getTeztnets([gnet_chain]),
  ...{ mainnet: mainnetMetadata },
};

deployStatusPage(provider, {
  networks: networks,
  teztnets: teztnets,
  statusPageFqdn: `status.${domainNameCom}`,
  chartRepoVersion: "7.0.9",
});
deployMetricsPage(provider, {
  metricsPageFqdn: `metrics.${domainNameCom}`,
});

// Redirects .xyz to .com

function createDomainRedirectIngress(
  srcDomain: string,
  destDomain: string,
): k8s.networking.v1.Ingress {
  return new k8s.networking.v1.Ingress(
    `ingress-redirect-${srcDomain}`,
    {
      metadata: {
        annotations: {
          "kubernetes.io/ingress.class": "nginx",
          "cert-manager.io/cluster-issuer": "letsencrypt-prod",
          "nginx.ingress.kubernetes.io/enable-cors": "true",
          "nginx.ingress.kubernetes.io/cors-allow-origin": "*",
          "nginx.ingress.kubernetes.io/server-snippet": `return 301 $scheme://${destDomain}$request_uri;`,
        },
      },
      spec: {
        tls: [
          {
            hosts: [srcDomain],
            secretName: `${srcDomain}-secret`,
          },
        ],
        rules: [
          {
            host: srcDomain,
          },
        ],
      },
    },
    { provider },
  );
}

// Define your domain name and a suitable name for the managed zone
const domainName = "teztnets.xyz";
const managedZoneName = "teztnets-zone";

// Create a managed DNS zone
const dnsZone = new gcp.dns.ManagedZone(managedZoneName, {
  name: managedZoneName,
  dnsName: domainName + ".",
  description: "Managed zone for " + domainName,
});

createDomainRedirectIngress("teztnets.xyz", "teztnets.com");
