declare module 'react-simple-maps' {
  import * as React from 'react'

  export interface ComposableMapProps {
    projection?: string
    projectionConfig?: { scale?: number; center?: [number, number] }
    width?: number
    height?: number
    style?: React.CSSProperties
    children?: React.ReactNode
  }

  export const ComposableMap: React.FC<ComposableMapProps>
  export const ZoomableGroup: React.FC<{
    center?: [number, number]
    zoom?: number
    minZoom?: number
    maxZoom?: number
    children?: React.ReactNode
  }>
  export const Geographies: React.FC<{
    geography: string | object
    children: (data: { geographies: any[] }) => React.ReactNode
  }>
  export const Geography: React.FC<{
    geography: any
    fill?: string
    stroke?: string
    strokeWidth?: number
    style?: any
    onMouseEnter?: (event: any) => void
    onMouseLeave?: (event: any) => void
    onClick?: (event: any) => void
  }>
  export const Marker: React.FC<{
    coordinates: [number, number]
    onMouseEnter?: (event: any) => void
    onMouseLeave?: (event: any) => void
    onClick?: (event: any) => void
    children?: React.ReactNode
  }>
}

