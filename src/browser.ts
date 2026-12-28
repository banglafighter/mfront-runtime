import { createContext, type Context } from "react"

export { createRoot } from "react-dom/client"
export {
    createBrowserRouter,
    Outlet,
    RouterProvider,
    useLocation,
    useMatches,
    useNavigate,
    useNavigation,
    useParams,
    useSearchParams, type RouteObject,
} from "react-router"

type PageTitleSetter = (title: string | undefined) => void
export const PageTitleContext: Context<PageTitleSetter | null> = createContext<PageTitleSetter | null>(null)
