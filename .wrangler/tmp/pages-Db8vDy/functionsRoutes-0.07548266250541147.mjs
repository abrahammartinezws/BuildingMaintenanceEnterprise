import { onRequestGet as __api_availability_js_onRequestGet } from "C:\\Users\\bamba\\OneDrive\\Desktop\\bme-sitio\\functions\\api\\availability.js"
import { onRequestPost as __api_book_js_onRequestPost } from "C:\\Users\\bamba\\OneDrive\\Desktop\\bme-sitio\\functions\\api\\book.js"
import { onRequestGet as __api_release_js_onRequestGet } from "C:\\Users\\bamba\\OneDrive\\Desktop\\bme-sitio\\functions\\api\\release.js"
import { onRequest as __api_book_js_onRequest } from "C:\\Users\\bamba\\OneDrive\\Desktop\\bme-sitio\\functions\\api\\book.js"

export const routes = [
    {
      routePath: "/api/availability",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_availability_js_onRequestGet],
    },
  {
      routePath: "/api/book",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_book_js_onRequestPost],
    },
  {
      routePath: "/api/release",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_release_js_onRequestGet],
    },
  {
      routePath: "/api/book",
      mountPath: "/api",
      method: "",
      middlewares: [],
      modules: [__api_book_js_onRequest],
    },
  ]