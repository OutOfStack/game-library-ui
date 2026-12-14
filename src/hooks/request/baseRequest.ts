import { IValidationResponse } from "../../types/Validation"

const baseRequest = async<T> (url: string, initConfig: RequestInit): Promise<[T | number | null, IValidationResponse | string | null]> => {
  try {
    const resp = await fetch(url, initConfig)
    if (!resp.ok) {
      try {
        const body: IValidationResponse = await resp.json()
        body.headers = resp.headers
        body.status = resp.status
        return [null, body]
      } catch(e) {
        if (initConfig.signal?.aborted) throw e
        console.error(e)
        return [resp.status, resp.statusText || 'An error occured while fetching data']
      }
    } else {
      if (resp.status === 204 || resp.headers.get('content-length') === '0') {
        return [resp.status as T, null]
      }
      return [await resp.json(), null]
    }
  }
  catch(e) {
    if (initConfig.signal?.aborted) throw e
    console.error(e)
    return [null, 'An error occured']
  }
}

const noContentRequest = async (url: string, config: RequestInit): Promise<IValidationResponse | string | null> => {
  const [_, err] = await baseRequest(url, config)
  return err
}

const throwRequestError = (error: IValidationResponse | string | null) => {
  if (typeof error === 'string') throw new Error(error)
  if (error) {
    const message = error.fields?.map(f => `${f.field}: ${f.error}`).join('; ') || error.error
    throw new Error(message || 'Request failed')
  }
}

const queryRequest = async <T extends object>(url: string, config: RequestInit): Promise<T> => {
  const [data, error] = await baseRequest<T>(url, config)
  throwRequestError(error)
  if (data == null || typeof data === 'number') throw new Error('Empty response from server')
  return data
}

export { baseRequest, noContentRequest, queryRequest, throwRequestError }
