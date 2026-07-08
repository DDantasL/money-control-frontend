export function splitEvenly(
  total: number,
  userIds: number[],
): { user_id: number; split_value: string }[] {
  if (userIds.length === 0) return [];

  const perUser = Math.floor((total / userIds.length) * 100) / 100;
  const splits = userIds.map((userId) => ({
    user_id: userId,
    split_value: perUser.toFixed(2),
  }));

  const assigned = perUser * userIds.length;
  const remainder = Math.round((total - assigned) * 100) / 100;
  if (remainder !== 0) {
    splits[0] = {
      ...splits[0],
      split_value: (perUser + remainder).toFixed(2),
    };
  }

  return splits;
}
