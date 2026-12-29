import { Checker } from "../components/Checker";
import { RecentSeals } from "../components/SealTable";

export function Verify() {
  return (
    <>
      <div className="hero">
        <h1 tabIndex={-1}>Prove the result was not changed.</h1>
        <p className="lede">Seal stores a fingerprint of an AI result onchain. Anyone can check it.</p>
      </div>
      <Checker />
      <RecentSeals />
      <section className="prose-pair">
        <div className="panel">
          <h2>What a seal proves</h2>
          <p>Seal proves the result was not changed since it was sealed.</p>
          <p>
            Seal does not prove the result is true, good, or made by a specific model. Labels such as “Research report”
            or “Agent 214” are written by the sealer. They are not proof of identity.
          </p>
          <a className="button" href="#/create">Create a seal</a>
        </div>
        <div className="panel">
          <h2>How a check works</h2>
          <ol>
            <li>The site reads the stored hash and the creator from the registry.</li>
            <li>Your browser recomputes the hash from your copy. The copy stays on your device.</li>
            <li>The two hashes are compared. Same hash: intact. Different hash: changed.</li>
          </ol>
        </div>
      </section>
    </>
  );
}
