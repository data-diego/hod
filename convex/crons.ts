import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
crons.interval("forget expired agent sign-ins", { hours: 24 }, internal.oauth.purge);

export default crons;
