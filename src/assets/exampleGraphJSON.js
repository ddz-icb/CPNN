import exampleGraphData from "./exampleGraphData.json" with { type: "json" };
import {
  getPersistableGraphSettingsDefaults,
} from "../components/domain/service/graph_settings/graphSettingsSchema.js";
import { ibmAntiBlindness, manyColors } from "../components/domain/service/graph_settings/graphSettingsDefaults.js";

const graphSettingsDefaults = getPersistableGraphSettingsDefaults();

export const exampleGraphJson = {
  name: "ExampleGraph",
  data: {
    ...exampleGraphData,
    ...graphSettingsDefaults,
    colorscheme: {
      ...graphSettingsDefaults.colorscheme,
      nodeColorscheme: manyColors,
      linkColorscheme: ibmAntiBlindness,
    },
  },
};
