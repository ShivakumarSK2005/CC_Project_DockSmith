  const { handleCopy } = require("./copy");
  const { handleRun } = require("./runStep");
  const { saveImage } = require("./image");
  const { generateCacheKey, getCache, setCache } = require("./cache");

  function buildImage(tag, steps, context) {
    console.log("Starting build...\n");

    const state = { layers: [] };

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];

     const totalSteps = steps.length;

console.log(`Step ${i + 1}/${totalSteps} : ${step.instruction} ${step.args}`);

      switch (step.instruction) {

        // 🔹 FROM
        case "FROM":
          console.log("Using base image");
          break;
    // COPY 
        case "COPY": {
    handleCopy(step.args, context, state);
      break;
      }	

        // 🔹 RUN (with cache)
        case "RUN": {
          const key = generateCacheKey({
            prevLayer: state.layers[state.layers.length - 1]?.digest || "base",
            instruction: step.args
          });

          const cached = getCache(key);

          if (cached) {
            console.log("[CACHE HIT] RUN");

            state.layers.push({
              digest: cached,
              size: 0,
              createdBy: `RUN ${step.args}`
            });
          } else {
            handleRun(step.args, state);

            const lastLayer = state.layers[state.layers.length - 1];
            setCache(key, lastLayer.digest);
          }

          break;
        }

        // 🔹 CMD
        case "CMD":
          state.cmd = JSON.parse(step.args);
          break;
     case "ENV": {
  const parts = step.args.trim().split(/\s+/); // handles multiple spaces

  const key = parts[0];
  const value = parts.slice(1).join(" ");

  if (!state.env) state.env = {};

  state.env[key] = value;

  console.log(`[ENV] ${key}=${value}`);

  break;
}
    
        // WORKING DIR
    case "WORKDIR": {
      state.workdir = step.args;

      console.log(`[WORKDIR] ${step.args}`);
      break;
    }

        // 🔹 UNKNOWN
        default:
          console.log("Unknown instruction");
      }
    }

    // 🔥 Save final image
    saveImage(tag, state);

    console.log("\nBuild complete");
  }

  module.exports = { buildImage };
