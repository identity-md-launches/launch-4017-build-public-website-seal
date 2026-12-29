import { Checker } from "../components/Checker";
import { Empty, LoadError } from "../components/SealTable";
import { SealNotFound, type Registry } from "../lib/registry";
import { offlineReason, useLoad, useSite } from "../lib/site";

export function SealPage({ id }: { id: bigint }) {
  const { config, registry } = useSite();
  return (
    <>
      <p className="back"><a href="#/seals">All seals</a></p>
      {registry ? <LiveSeal registry={registry} id={id} /> : (
        <>
          <div className="page-head"><h1 tabIndex={-1}>Seal {String(id)}</h1></div>
          <section className="panel">
            <Empty title="This seal cannot be loaded">
              <p className="muted">{offlineReason(config)} There is no stored hash to show or check.</p>
              <a className="button" href="#/">Go to Verify</a>
            </Empty>
          </section>
        </>
      )}
    </>
  );
}

function LiveSeal({ registry, id }: { registry: Registry; id: bigint }) {
  const [seal, retry] = useLoad(() => registry.find({ by: "id", id }), [registry, id]);
  const [tx] = useLoad(() => registry.transactionOf(id), [registry, id]);
  const explorer = registry.config.chain.explorerUrl;
  return (
    <>
      <div className="page-head">
        <h1 tabIndex={-1}>Seal {String(id)}</h1>
        {seal.state === "ready" && explorer && (
          <p>
            {tx.state === "ready" && tx.data
              ? <a href={`${explorer}/tx/${tx.data}`} target="_blank" rel="noreferrer">View the sealing transaction</a>
              : <a href={`${explorer}/address/${registry.config.address}`} target="_blank" rel="noreferrer">View the registry on the explorer</a>}
          </p>
        )}
      </div>
      {seal.state === "ready" ? <Checker seal={seal.data} /> : (
        <section className="panel">
          {seal.state === "loading" ? <p className="muted" role="status">Loading the seal…</p>
            : seal.error instanceof SealNotFound
              ? <Empty title="No seal with this number"><a className="button" href="#/seals">Browse seals</a></Empty>
              : <LoadError retry={retry}>The registry could not be read, so this seal is not shown.</LoadError>}
        </section>
      )}
    </>
  );
}
