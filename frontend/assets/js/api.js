var J = {'Content-Type': 'application/json'};
function api(path, opts){
  return fetch('../backend/endpoints/' + path, Object.assign({credentials: 'same-origin'}, opts || {}))
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return {ok: r.ok, status: r.status, data: d}; }); })
    .catch(function () { return {ok: false, status: 0, data: {error: 'generic'}}; });
}
