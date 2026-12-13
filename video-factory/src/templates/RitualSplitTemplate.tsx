import { FootageCut } from "../components/FootageCut";
import type { FactoryProps } from "../types";

const GOLD = "#F59E0B";

export const RitualSplitTemplate: React.FC<FactoryProps> = (props) => (
  <FootageCut {...props} highlightColor={GOLD} />
);
