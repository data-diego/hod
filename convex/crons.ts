import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
crons.interval("forget expired agent sign-ins", { hours: 24 }, internal.oauth.purge);
crons.interval("delete uploads no team uses", { hours: 1 }, internal.agent.sweepUploads, {});

export default crons;
