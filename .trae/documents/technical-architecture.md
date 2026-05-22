## 1. 架构设计

```mermaid
graph TD
    subgraph "纯前端浏览器运行"
        A["HTML 页面"] --> B["D3.js 可视化"]
        B --> C["地球投影渲染"]
        B --> D["交互事件处理"]
        E["数据处理模块"] --> B
        F["本地 JSON 数据"] --> E
        G["样式 (CSS)"] --> A
    end
```

## 2. 技术描述

- **前端框架**：原生 HTML/CSS/JavaScript (无框架，纯前端)
- **可视化库**：D3.js v7 (d3-geo, d3-selection, d3-transition)
- **构建工具**：无构建步骤，直接浏览器运行
- **数据来源**：OpenFlights 公开数据 (静态 JSON 文件)
- **部署方式**：静态 HTML 文件，可直接打开运行

## 3. 文件结构

| 文件路径 | 用途 |
|----------|------|
| /index.html | 主页面入口 |
| /css/style.css | 样式文件 |
| /js/app.js | 主应用逻辑 |
| /js/geo.js | 地理投影和渲染模块 |
| /js/data.js | 数据加载和处理模块 |
| /data/airports.json | 机场数据 (精简版) |
| /data/routes.json | 航线数据 (精简版) |
| /data/airlines.json | 航空公司数据 |

## 4. 核心模块说明

### 4.1 地球投影模块 (geo.js)
- 使用 `d3.geoOrthographic()` 正交投影
- 支持 `d3.geoGlobe()` 或自定义球面投影
- 实现拖拽旋转、滚轮缩放
- 陆地边界使用 TopoJSON 格式

### 4.2 数据处理模块 (data.js)
- 异步加载 JSON 数据文件
- 数据清洗和字段映射
- 计算机场连通度（航线数量）
- 按航空公司分组航线数据

### 4.3 交互模块 (app.js)
- 鼠标悬停事件处理
- 航空公司筛选逻辑
-  tooltip 信息展示
- 航线粗细映射算法

## 5. 数据模型

### 5.1 机场数据结构
```typescript
interface Airport {
  id: string;
  name: string;
  city: string;
  country: string;
  iata: string;
  lat: number;
  lng: number;
  connections?: number;
}
```

### 5.2 航线数据结构
```typescript
interface Route {
  airline: string;
  airlineId: string;
  source: string;
  sourceId: string;
  dest: string;
  destId: string;
  codeshare: boolean;
  stops: number;
  equipment: string;
  frequency?: number;
}
```

### 5.3 航空公司数据结构
```typescript
interface Airline {
  id: string;
  name: string;
  alias: string;
  iata: string;
  icao: string;
  callsign: string;
  country: string;
  active: boolean;
}
```

## 6. 性能优化策略

- **数据精简**：只保留主要机场和高频航线
- **按需渲染**：筛选航空公司时只重绘相关航线
- **层级优化**：地球背景 → 航线 → 机场标记的绘制顺序
- **事件节流**：鼠标移动事件使用节流优化
