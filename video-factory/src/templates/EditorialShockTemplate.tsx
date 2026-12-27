import { FootageCut } from "../components/FootageCut";
import type { FactoryProps } from "../types";

const EMERALD = "#10B981";

export const EditorialShockTemplate: React.FC<FactoryProps> = (props) => (
  <FootageCut {...props} highlightColor={EMERALD} />
);
