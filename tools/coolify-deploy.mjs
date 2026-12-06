import { pathToFileURL } from 'node:url';

export function deploymentUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw Error('Configure COOLIFY_DEPLOY_WEBHOOK nos secrets do GitHub.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.pathname !== '/api/v1/deploy')
    throw Error('COOLIFY_DEPLOY_WEBHOOK deve ser o webhook HTTPS autenticado do Coolify, sem credenciais na URL.');
  const uuid = url.searchParams.get('uuid');
  if (!uuid || !/^[a-zA-Z0-9_-]{8,80}$/.test(uuid) || url.searchParams.getAll('uuid').length !== 1
      || [...url.searchParams.keys()].some(key => !['uuid', 'force', 'cancel_previous'].includes(key)))
    throw Error('Use o webhook de uma unica aplicacao de producao, sem tags ou previews.');
  url.search = new URLSearchParams({ uuid, force: 'false', cancel_previous: 'queued' }).toString();
  return url;
}

export async function requestDeployment({ webhook, token, fetchImpl = fetch }) {
  const url = deploymentUrl(webhook);
  if (!token?.trim() || /[\r\n]/.test(token)) throw Error('Configure COOLIFY_TOKEN nos secrets do GitHub.');
  let response;
  try {
    response = await fetchImpl(url, { method: 'POST', redirect: 'error',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
  } catch {
    // No automatic POST retry: the server may have queued the deployment before a network failure.
    throw Error('Nao foi possivel confirmar o pedido. Confira o Coolify antes de repetir a execucao.');
  }
  if (!response.ok) throw Error(`Coolify recusou o pedido (HTTP ${response.status}). Confira API Access, permissoes e validade do token.`);
  let data;
  try { data = await response.json(); } catch { throw Error('Coolify retornou uma resposta invalida. Confira Deployment Logs antes de repetir.'); }
  const id = data?.deployments?.[0]?.deployment_uuid;
  if (!Array.isArray(data?.deployments) || data.deployments.length !== 1 || typeof id !== 'string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(id))
    throw Error('Resposta sem identificador unico de deploy. Confira Deployment Logs antes de repetir.');
  return id;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const id = await requestDeployment({ webhook: process.env.COOLIFY_DEPLOY_WEBHOOK, token: process.env.COOLIFY_TOKEN });
    console.log(`Pedido aceito pelo Coolify. Deployment UUID: ${id}`);
    console.log('Confirme a conclusao e a saude da aplicacao em Deployment Logs; aceite nao significa deploy concluido.');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
