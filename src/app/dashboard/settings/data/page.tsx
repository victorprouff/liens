import { ExportImportSection } from "../_components/ExportImportSection";
import { LinktreeImportSection } from "../_components/LinktreeImportSection";

/** Data: import from Linktree, export / import a backup. */
export default function DataSettingsPage() {
  return (
    <>
      <LinktreeImportSection />
      <ExportImportSection />
    </>
  );
}
