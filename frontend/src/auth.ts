import { UserManager, WebStorageStateStore } from 'oidc-client-ts'
const domain = import.meta.env.VITE_COGNITO_DOMAIN as string
const issuer = import.meta.env.VITE_COGNITO_ISSUER as string
const redirectUri = import.meta.env.VITE_COGNITO_REDIRECT_URI as string
export const auth = new UserManager({
  authority: issuer,
  metadata: {
    issuer,
    authorization_endpoint: `${domain}/oauth2/authorize`,
    token_endpoint: `${domain}/oauth2/token`,
    end_session_endpoint: `${domain}/logout`,
    jwks_uri: `${issuer}/.well-known/jwks.json`,
  },
  client_id: import.meta.env.VITE_COGNITO_CLIENT_ID as string,
  redirect_uri: redirectUri,
  post_logout_redirect_uri: redirectUri,
  response_type: 'code', scope: 'openid email',
  userStore: new WebStorageStateStore({ store: window.sessionStorage }),
})
