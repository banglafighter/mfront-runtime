import axios from "axios"

export type { AxiosProgressEvent } from "axios"
export { isAxiosError, isCancel } from "axios"

export const axiosAdapter = axios.create({
    validateStatus: () => true,
    transitional: { clarifyTimeoutError: true },
    paramsSerializer: { indexes: null },
})
