import { Request, Response } from "express";
import {
  KompassiRedirectResponse,
  PostKompassiLoginRedirectRequest,
  PostKompassiLoginRequest,
  PostKompassiLoginResponse,
  PostVerifyKompassiLoginRequest,
  PostVerifyKompassiLoginResponse,
} from "shared/types/api/login";
import {
  doKompassiLogin,
  getBaseUrl,
  verifyKompassiLogin,
} from "server/features/kompassi-login/kompassiLoginService";
import { getAuthUrl } from "server/features/kompassi-login/kompassiLoginUtils";
import { getAuthUserId } from "server/middleware/requireAuth";

export const postKompassiLoginRedirect = (
  req: Request<unknown, unknown, PostKompassiLoginRedirectRequest>,
  res: Response<KompassiRedirectResponse>,
): Response => {
  if (!req.headers.origin) {
    return res.sendStatus(422);
  }

  return res.status(302).json({
    location: getAuthUrl(req.headers.origin, req.body.state),
  });
};

export const postKompassiLoginCallback = async (
  req: Request<unknown, unknown, PostKompassiLoginRequest>,
  res: Response<PostKompassiLoginResponse>,
): Promise<Response> => {
  if (!req.headers.origin) {
    return res.sendStatus(422);
  }

  const { code } = req.body;

  const response = await doKompassiLogin(code, req.headers.origin);
  return res.json(response);
};

export const postVerifyKompassiLogin = async (
  req: Request<unknown, unknown, PostVerifyKompassiLoginRequest>,
  res: Response<PostVerifyKompassiLoginResponse>,
): Promise<Response> => {
  const { username } = req.body;
  const response = await verifyKompassiLogin(getAuthUserId(req), username);
  return res.json(response);
};

export const postKompassiLogoutRedirect = (
  req: Request,
  res: Response<KompassiRedirectResponse>,
): Response => {
  if (!req.headers.origin) {
    return res.sendStatus(422);
  }

  return res.status(302).json({
    location: `${getBaseUrl()}/logout?next=${
      req.headers.origin
    }/kompassi-logout-callback`,
  });
};
