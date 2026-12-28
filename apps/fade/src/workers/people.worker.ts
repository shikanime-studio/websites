import { servePeopleWorker } from "@shikanime-studio/people/worker";

// Finding people takes seconds: photos are drawn in a worker of their own.
servePeopleWorker((id) => `/api/models/${id}`);
