// Match the registered switch, independent of discovery or display order.
export function toolGroup(permission: string) {
  if (permission.startsWith('payload-mcp-tool.')) return '自訂工具';
  return /^(header|footer)\./.test(permission) ? '全域工具' : '集合工具';
}
