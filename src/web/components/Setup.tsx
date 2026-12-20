import { importCsv, loadDemo } from "../data/sources.ts";
import { RockFace, Tape } from "./chalk.tsx";
import { RopeAndBrush } from "./Gear.tsx";
import { CsvButton, KeyForm, useDataActions } from "./DataMenu.tsx";

export function Setup({ onChanged }: { onChanged: () => void }) {
  const { busy, error, run } = useDataActions(onChanged);
  return (
    <main className="setup">
      <div className="page-rock" aria-hidden="true">
        <RockFace rock="basalt" />
      </div>
      <RopeAndBrush className="setup__kit" />
      <Tape tilt={-3}>Year on Rock</Tape>
      <h1 className="chalk-text setup__title">
        Your year
        <br />
        <span className="accent">on rock.</span>
      </h1>
      <p className="setup__lede">
        Bring your theCrag logbook. We'll chalk up your days out, hardest sends,
        project of the year and climbing personality.
      </p>
      <div className="setup__options">
        <div className="option">
          <h2>Sync with theCrag</h2>
          <p>
            Supporters can paste a{" "}
            <a
              href="https://www.thecrag.com/en/article/logbookreadapi"
              target="_blank"
              rel="noopener noreferrer"
            >
              Logbook Read API key
            </a>
            . We read your logbook one page a second and keep it in this browser
            only. Notes are never kept.
          </p>
          <KeyForm onChanged={onChanged} />
        </div>
        <div className="option">
          <h2>Upload a CSV export</h2>
          <p>
            <a
              href="https://www.thecrag.com/en/article/exportlogbook"
              target="_blank"
              rel="noopener noreferrer"
            >
              Export your logbook as CSV
            </a>{" "}
            from theCrag, then choose the file. It's read in your browser and
            never uploaded.
          </p>
          <CsvButton
            className="btn btn--light"
            disabled={!!busy}
            onFile={(f) => run("Importing", () => importCsv(f))}
          >
            {busy === "Importing" ? "Importing…" : "Choose CSV file"}
          </CsvButton>
        </div>
        <div className="option">
          <h2>Just looking?</h2>
          <p>Try it with an invented climber's year.</p>
          <button
            className="btn btn--ghost"
            disabled={!!busy}
            onClick={() => run("Loading", loadDemo)}
          >
            Load demo data
          </button>
        </div>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
