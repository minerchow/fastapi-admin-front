/**
 * 业务码：与后端 utils/error_codes.py 保持一致，后端新增需同步。
 * 注意：认证 / 授权类业务码必须落在 2xxxx 区间，前端据此判定登录态失效。
 */
export const ErrorCode = {
  SUCCESS: 200,

  // 通用 1xxxx
  COMMON_ERROR: 10000,
  PARAM_INVALID: 10001,
  RESOURCE_NOT_FOUND: 10002,
  OPERATION_NOT_ALLOWED: 10003,
  DATA_CONFLICT: 10004,

  // 认证 / 授权 2xxxx
  UNAUTHORIZED: 20001,
  TOKEN_EXPIRED: 20002,
  TOKEN_INVALID: 20003,
  PERMISSION_DENIED: 20004,

  // 用户 3xxxx
  USER_NOT_FOUND: 30001,
  USER_ALREADY_EXISTS: 30002,
  PASSWORD_INCORRECT: 30003,
  USER_DISABLED: 30004,

  // 业务资源 4xxxx
  ARTICLE_NOT_FOUND: 40001,
  ROLE_NOT_FOUND: 40002,
  MENU_NOT_FOUND: 40003,
  MENU_HAS_CHILDREN: 40004,
} as const;

export type ErrorCodeValue = (typeof ErrorCode)[keyof typeof ErrorCode];

/** 认证授权段（2xxxx）：任意该段业务码都视为登录态失效，需要重新登录 */
export const isAuthErrorCode = (code?: number): boolean =>
  typeof code === "number" && code >= 20000 && code < 30000;
