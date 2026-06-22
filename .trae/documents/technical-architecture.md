## 1. 架构设计

```mermaid
flowchart TB
    subgraph "前端层"
        A["React App"] --> B["3D场景组件"]
        B --> C["GlassCup 玻璃杯组件"]
        B --> D["WaterSurface 水面组件"]
        B --> E["WaterOverflow 溢出水粒子组件"]
        B --> F["InteractionController 交互控制器"]
        B --> G["UI Overlay UI覆盖层"]
    end
    subgraph "3D渲染层"
        H["@react-three/fiber"] --> I["Three.js WebGL"]
        H --> J["@react-three/drei 辅助工具"]
        H --> K["@react-three/postprocessing 后处理"]
    end
    subgraph "状态管理层"
        L["Zustand Store"] --> M["水量状态"]
        L --> N["倾斜角度状态"]
        L --> O["交互状态"]
    end
    B --> H
    F --> L
```

## 2. 技术说明

- 前端框架：React@18 + TypeScript + Vite
- 样式方案：Tailwind CSS@3
- 3D渲染：Three.js + @react-three/fiber + @react-three/drei + @react-three/postprocessing
- 状态管理：Zustand
- 初始化工具：vite-init（react-ts 模板）
- 后端：无
- 数据库：无

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| / | 主页面，包含3D水杯模拟场景 |

## 4. 核心技术方案

### 4.1 水面物理模拟

水面始终保持在世界坐标系中水平（Y轴法线朝上），当杯子倾斜时水面相对于杯体位置发生变化：

- 杯子倾斜角度通过四元数表示，水面法线始终为世界空间的 (0, 1, 0)
- 水面高度根据杯中水量和倾斜角度实时计算
- 水面使用自定义着色器实现波纹效果，通过时间uniform驱动正弦波叠加

### 4.2 溢出检测与动画

- 计算水面与杯口平面的交线，当水面在杯口最低点之上时触发溢出
- 溢出速率与倾斜角度和超出量成正比
- 溢出水使用粒子系统：粒子从杯口溢出点生成，沿杯壁滑落，到达杯底后消失
- 粒子路径沿杯壁表面（圆柱面）运动，受重力影响向下加速

### 4.3 交互控制

- 鼠标按下时记录起始位置，拖拽计算X/Z方向偏移量映射为倾斜角度
- 最大倾斜角度限制为约80度
- 松开鼠标后杯子以阻尼弹簧方式缓慢回正（每帧插值回零角度）
- 水面晃动使用阻尼弹簧模型，在回正过程中逐渐衰减

### 4.4 水量管理

- 水量用0-1的浮点数表示（0=空，1=满）
- 溢出时按帧减少水量
- 水面高度 = 基础高度 × 当前水量比例
- 水量为0时显示重新斟满按钮，点击后水量恢复至初始值

### 4.5 玻璃杯渲染

- 杯体使用 LatheGeometry 生成旋转体，内壁和外壁分开建模
- 材质使用 MeshPhysicalMaterial 的 transmission 属性实现透明玻璃效果
- 杯壁厚度通过内外壁间距体现
- 杯口边缘添加高光效果

