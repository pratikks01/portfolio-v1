import data from "./resume.json";
import { resumeSchema } from "./schema";

export default resumeSchema.parse(data);
