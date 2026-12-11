import { Composition } from "remotion";
import { burnorwishPreview, storyPreview, vialongevitaPreview } from "./previewProps";
import { EditorialRevealTemplate } from "./templates/EditorialRevealTemplate";
import { EditorialShockTemplate } from "./templates/EditorialShockTemplate";
import { RitualSplitTemplate } from "./templates/RitualSplitTemplate";
import { StoryHookTemplate } from "./templates/StoryHookTemplate";
import { FPS, HEIGHT, WIDTH } from "./format";

const meta = ({ props }: { props: { durationInFrames: number } }) => ({
  durationInFrames: props.durationInFrames,
});

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="RitualSplit"
        component={RitualSplitTemplate}
        durationInFrames={burnorwishPreview.durationInFrames}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={burnorwishPreview}
        calculateMetadata={meta}
      />
      <Composition
        id="EditorialShock"
        component={EditorialShockTemplate}
        durationInFrames={vialongevitaPreview.durationInFrames}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={vialongevitaPreview}
        calculateMetadata={meta}
      />
      <Composition
        id="EditorialReveal"
        component={EditorialRevealTemplate}
        durationInFrames={vialongevitaPreview.durationInFrames}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={vialongevitaPreview}
        calculateMetadata={meta}
      />
      <Composition
        id="StoryHook"
        component={StoryHookTemplate}
        durationInFrames={storyPreview.durationInFrames}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={storyPreview}
        calculateMetadata={meta}
      />
    </>
  );
};
