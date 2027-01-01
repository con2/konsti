import { Request, Response } from "express";
import { GetResultsResponse } from "shared/types/api/results";
import { fetchResults } from "server/features/results/resultsService";

export const getResults = async (
  _req: Request,
  res: Response<GetResultsResponse>,
): Promise<Response> => {
  const response = await fetchResults();
  return res.json(response);
};
