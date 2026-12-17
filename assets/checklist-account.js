'use strict';
// The database independently enforces ownership for each operation.
function checklistAccount(database, user) {
  const id = user.id;
  async function rows(query) {
    const result = await query;
    if (result.error || !Array.isArray(result.data)) throw new Error('读取或保存账号进度失败');
    return result.data;
  }
  const table = () => database.from('study_checklist');
  return {
    async read() {
      if (!id) throw new Error('会话缺少账号标识');
      return rows(table().select('task_key,completed').eq('owner_id', id));
    },
    async save(key, value, exists) {
      if (!id) throw new Error('会话缺少账号标识');
      const update = () => rows(table().update({completed:value}).eq('owner_id', id).eq('task_key', key).select('task_key,completed'));
      let saved;
      if (exists) saved = await update();
      else {
        const result = await table().insert({owner_id:id,task_key:key,completed:value}).select('task_key,completed');
        if (result.error?.code === '23505') saved = await update();
        else if (!result.error) saved = result.data;
      }
      if (saved?.length !== 1 || saved[0].completed !== value) throw new Error('未确认保存结果');
    }
  };
}
if (typeof module !== 'undefined') module.exports = checklistAccount;
