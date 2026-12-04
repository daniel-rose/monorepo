import type { SecretPattern } from './types'

// Credential patterns a note and its quote are checked against, one or more
// per rule of secretlint's recommended preset (`presetRecommend` of
// `@secretlint/core/builtin` since secretlint 14; `rule` is the
// rule's id without `@secretlint/secretlint-rule-`). The mod has no runtime
// dependencies, so it cannot run secretlint itself; tests/secrets.test.ts
// fails when the preset gains a rule this list neither covers nor skips, and
// when secretlint finds a sample these patterns miss.
//
// Looser than secretlint where that is cheap (a refused note is retyped, a
// stored secret leaks into every session). Every quantifier is bounded and
// none is nested, so no text backtracks for long.
const SECRETS = {
  patterns: [
    {
      rule: 'aws',
      pattern:
        /\b(?:A3T[A-Z0-9]|AKIA|AGPA|AIDA|AROA|AIPA|ANPA|ANVA|ASIA)[A-Z0-9]{16}\b/,
    },
    {
      rule: 'aws',
      pattern: /aws.{0,20}secret.{0,20}[A-Za-z0-9/+=]{40}/i,
    },
    {
      rule: 'aws',
      pattern: /aws.{0,20}account.{0,20}\d{4}-?\d{4}-?\d{4}/i,
    },
    { rule: 'gcp', pattern: /"private_key(?:_id)?"\s{0,5}:/ },
    {
      rule: 'privatekey',
      pattern: /-----BEGIN[ A-Z]{0,20}PRIVATE KEY/,
    },
    { rule: 'npm', pattern: /\bnpm_[A-Za-z0-9_]{36}/ },
    { rule: 'npm', pattern: /_authToken=[^\s$]/ },
    {
      rule: 'basicauth',
      pattern: /\b[a-z][a-z0-9+.-]{1,20}:\/\/[^\s:/@]{1,256}:[^\s/@]{1,256}@/i,
    },
    {
      rule: 'slack',
      pattern: /\bx(?:oxb|oxp|app|oxa|oxo|oxr)-[A-Za-z0-9-]{10,250}/,
    },
    { rule: 'slack', pattern: /hooks\.slack\.com\/services\/T/i },
    {
      rule: 'sendgrid',
      pattern: /\bSG\.[\w-]{10,128}\.[\w-]{10,128}/,
    },
    { rule: 'shopify', pattern: /\bshp(?:pa|ca|at|ss)_[a-zA-Z0-9]{32,64}/ },
    { rule: 'stripe', pattern: /\b[rs]k_(?:live|test)_[a-zA-Z0-9]{16,99}/ },
    { rule: 'github', pattern: /\bgh[pousr]_[A-Za-z0-9_]{30,255}/ },
    { rule: 'github', pattern: /\bgithub_pat_[A-Za-z0-9_]{40,255}/ },
    { rule: 'github', pattern: /:x-oauth-basic@github\.com/ },
    { rule: 'gitlab', pattern: /\bglpat-[A-Za-z0-9_-]{20,128}/ },
    { rule: 'grafana', pattern: /\bglc_[A-Za-z0-9+/]{32,400}/ },
    { rule: 'grafana', pattern: /\bglsa_[A-Za-z0-9]{32}_[A-Fa-f0-9]{8}/ },
    {
      rule: 'openai',
      pattern: /\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,250}/,
    },
    { rule: 'anthropic', pattern: /\bsk-ant-[A-Za-z0-9_-]{20,250}/ },
    { rule: 'groq', pattern: /\bgsk_[a-zA-Z0-9]{40,60}/ },
    { rule: 'huggingface', pattern: /\bhf_[a-zA-Z]{30,40}/ },
    { rule: 'linear', pattern: /\blin_api_[a-zA-Z0-9_]{32,128}/ },
    { rule: 'notion', pattern: /\bntn_[A-Za-z0-9]{40,50}/ },
    { rule: '1password', pattern: /\bops_ey[A-Za-z0-9+/=]{100,1280}/ },
    {
      rule: 'database-connection-string',
      pattern:
        /\b(?:mongodb(?:\+srv)?|mysqlx?|postgres(?:ql)?):\/\/[^\s:/@]{1,100}:[^\s/@]{1,200}@/i,
    },
    { rule: 'hashicorp-vault', pattern: /\bhv[sbr]\.[A-Za-z0-9_-]{90,300}/ },
    { rule: 'vercel', pattern: /\bv(?:cp|ci|ca|cr|ck)_[A-Za-z0-9]{20,60}/ },
    { rule: 'databricks', pattern: /\bdapi[A-Fa-f0-9]{32}/ },
    { rule: 'docker', pattern: /\bdckr_pat_[a-zA-Z0-9_-]{27}/ },
    { rule: 'figma', pattern: /\bfigd_[A-Za-z0-9_-]{40,200}/ },
    { rule: 'cloudflare', pattern: /\bcf(?:k|ut|at)_[A-Za-z0-9]{48}/ },
    {
      rule: 'tailscale',
      pattern: /\btskey-[a-z]{2,20}-[0-9A-Za-z_]{8,40}-[0-9A-Za-z_]{16,60}/,
    },
    // Beyond the preset: a JSON Web Token, and a value assigned to a name
    // that says it is secret.
    {
      rule: 'jwt',
      pattern:
        /\beyJ[A-Za-z0-9_-]{10,1000}\.eyJ[A-Za-z0-9_-]{10,2000}\.[A-Za-z0-9_-]{10,1000}/,
    },
    {
      rule: 'assignment',
      pattern:
        /\b(?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key)["']?\s{0,3}[:=]\s{0,3}["']?[^\s"']{8,200}/i,
    },
  ] satisfies SecretPattern[],
  // Rules of the preset with no pattern here, and why.
  skippedRules: {
    'filter-comments':
      'Not a detector: it honours `secretlint-disable` comments in files.',
  } satisfies Record<string, string>,
}

export default SECRETS
