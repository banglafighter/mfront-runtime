export const HTTPMethod = {
    get: "GET",
    post: "POST",
    put: "PUT",
    delete: "DELETE",
    patch: "PATCH",
    head: "HEAD",
    options: "OPTIONS",
} as const

export type HTTPMethod = typeof HTTPMethod[keyof typeof HTTPMethod]
