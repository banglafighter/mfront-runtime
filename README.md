# mfront-runtime
Technology abstraction layer providing React, routing, state management, HTTP, storage and external integration adapters.

Internal adapter package. Applications use the React exports from `mfront`. The React adapter shares the application's React installation through a peer dependency.

The `mfront-runtime/axios` subpath isolates the Axios dependency. Applications use `axiosTransport` from `mfront`.
