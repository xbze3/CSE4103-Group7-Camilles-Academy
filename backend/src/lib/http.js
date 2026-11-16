/** Success responses always wrap the payload in `data`; lists add `meta` for pagination. */
export function sendData(res, data, status = 200) {
  res.status(status).json({ data });
}

export function sendPage(res, { items, meta }) {
  res.status(200).json({ data: items, meta });
}

export function requestContext(req) {
  return { actor: req.user, ip: req.ip ?? null };
}
