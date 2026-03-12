import { Response } from 'express'

interface SuccessResponse<T> {
  success: true
  data: T
  message?: string
}

interface ErrorResponse {
  success: false
  error: string
  code?: string
}

export const successResponse = <T>(
  res: Response, 
  data: T, 
  message?: string, 
  statusCode: number = 200
): Response<SuccessResponse<T>> => {
  const response: SuccessResponse<T> = {
    success: true,
    data
  }

  if (message) {
    response.message = message
  }

  return res.status(statusCode).json(response)
}

export const errorResponse = (
  res: Response, 
  message: string, 
  code?: string, 
  statusCode: number = 400
): Response<ErrorResponse> => {
  const response: ErrorResponse = {
    success: false,
    error: message
  }

  if (code) {
    response.code = code
  }

  return res.status(statusCode).json(response)
}