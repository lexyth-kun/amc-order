// One allowlist for the initial projection and all subsequent owner updates.
(function (root) {
  const fields = ['cat','name','kind','subtitle','logo','status','hidden','maintenance','badge','optionSortMode','stock','stok','soldCount','deleted','updatedAt'];
  const optionFields = ['name','label','highlight','available','unavailable','status','qris','qrisUrl','logo','image','hidden','deleted','sortPosition','position','stock','stok','stockCount','stokAkun','description','desc','price','serviceName','updatedAt'];
  function check(id) {
    if (!/^[a-zA-Z0-9_-]+$/.test(id) || id.startsWith('__') || ['constructor','prototype'].includes(id)) throw Error('Invalid catalog id');
  }
  function changes(id, option, data) {
    check(id);
    if (option !== null) check(option);
    const suffix = id + (option === null ? '' : '/options/' + option);
    const out = {};
    if (data === null) {
      out['service_overrides/' + suffix] = null;
      out['amc_public_services/' + suffix] = null;
      out['amc_partner_prices/' + id + (option === null ? '' : '/' + option)] = null;
      return out;
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Invalid catalog record');
    for (const [key,value] of Object.entries(data)) {
      if (value === undefined) continue;
      if (key === 'options' && option === null) {
        for (const [opt, row] of Object.entries(value || {})) Object.assign(out, changes(id,opt,row));
        continue;
      }
      check(key);
      out['service_overrides/' + suffix + '/' + key] = value;
      if ((option === null ? fields : optionFields).includes(key)) {
        if (value !== null && !['string','boolean','number'].includes(typeof value)) throw Error('Invalid catalog field');
        out['amc_public_services/' + suffix + '/' + key] = value;
      }
      if (option !== null && key === 'resellerPrice') {
        if (value !== null && (!Number.isSafeInteger(value) || value < 1000 || (data.price != null && value >= data.price))) throw Error('Invalid partner price');
        out['amc_partner_prices/' + id + '/' + option] = value;
      }
    }
    return out;
  }
  // Only for a new or empty projection. Does not include any private source path.
  function project(source) {
    const out = {};
    for (const [id,row] of Object.entries(source)) {
      if (id.startsWith('__')) continue;
      for (const [path,value] of Object.entries(changes(id,null,row))) {
        if (path.startsWith('amc_')) out[path] = value;
      }
    }
    return out;
  }
  root.AMCCatalog = { fields, optionFields, changes, project };
})(globalThis);
