import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.lukag712.scoutlist",
  appName: "ScoutList",
  webDir: "out",
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
  },
};

export default config;
