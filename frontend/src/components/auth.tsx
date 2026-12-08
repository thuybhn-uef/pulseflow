/** Barrel: auth UI lives in ./auth/* (no auth/index.ts on purpose, so this path stays unambiguous). */
export { useAuthText } from "./auth/copy";
export { AuthCard } from "./auth/AuthForm";
export type { AuthCardProps } from "./auth/AuthForm";
export { AuthModal, AuthPage } from "./auth/AuthModal";
export { AccountMenu } from "./auth/AccountMenu";
