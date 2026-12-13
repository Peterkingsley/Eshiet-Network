import {config} from './core.js'
import {buildApp} from './app.js'
const app=buildApp()
await app.listen({port:config.PORT,host:'0.0.0.0'})
