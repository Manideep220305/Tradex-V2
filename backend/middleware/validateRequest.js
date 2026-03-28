const validateBody = (schema) => (req, res, next) => {
  const parsed = schema.safeParse(req.body);

  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path?.[0] ? String(issue.path[0]) : 'body';
    return res.status(400).json({
      error: true,
      message: issue?.message || 'Invalid request body',
      field,
    });
  }

  req.body = parsed.data;
  return next();
};

module.exports = {
  validateBody,
};
