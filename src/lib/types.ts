export type Insight = {
  id: string;
  topic: string;
  insightText: string;
  createdAt: string;
};

export type Entry = {
  id: string;
  rawText: string;
  polishedText: string;
  doctorName: string;
  hospital: string;
  topic: string;
  actionToDo: string;
  createdAt: string;
  updatedAt: string;
  insightsStatus: "pending" | "done";
  insights: Insight[];
};
