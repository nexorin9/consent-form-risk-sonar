# 部署指南 - Consent Form Legal Risk Sonar

## 目录

- [快速开始](#快速开始)
- [Docker 部署](#docker-部署)
- [Docker Compose 部署](#docker-compose-部署)
- [手动部署](#手动部署)
- [环境变量配置](#环境变量配置)
- [健康检查](#健康检查)
- [生产环境建议](#生产环境建议)

---

## 快速开始

### Docker (推荐)

```bash
# 构建镜像
docker build -t consent-risk-sonar:latest .

# 运行容器
docker run -d \
  -p 3000:3000 \
  -e ANTHROPIC_API_KEY=your_api_key \
  -v $(pwd)/data:/app/data:ro \
  --name consent-risk-sonar \
  consent-risk-sonar:latest
```

### Docker Compose

```bash
# 启动服务
docker-compose up -d

# 查看日志
docker-compose logs -f api

# 停止服务
docker-compose down
```

---

## Docker 部署

### 前置要求

- Docker 20.10+
- Docker Buildx (用于多平台构建)

### 构建镜像

```bash
# 构建最新镜像
docker build -t consent-risk-sonar:latest .

# 构建并标记版本
docker build -t consent-risk-sonar:1.0.0 .

# 多平台构建 (可选)
docker buildx build --platform linux/amd64,linux/arm64 -t consent-risk-sonar:latest .
```

### 运行容器

```bash
# 基本运行
docker run -d \
  -p 3000:3000 \
  -e ANTHROPIC_API_KEY=sk-ant-xxx \
  --name consent-risk-sonar \
  consent-risk-sonar:latest

# 挂载配置和数据
docker run -d \
  -p 3000:3000 \
  -e ANTHROPIC_API_KEY=sk-ant-xxx \
  -v $(pwd)/config.json:/app/config.json:ro \
  -v $(pwd)/data:/app/data:ro \
  --name consent-risk-sonar \
  consent-risk-sonar:latest
```

---

## Docker Compose 部署

### 1. 创建环境变量文件

```bash
# 创建 .env 文件
cat > .env << EOF
ANTHROPIC_API_KEY=sk-ant-xxx
EOF
```

### 2. 启动服务

```bash
# 前台启动
docker-compose up

# 后台启动
docker-compose up -d

# 带日志跟踪
docker-compose up -d && docker-compose logs -f
```

### 3. 验证服务

```bash
# 检查健康状态
curl http://localhost:3000/api/health

# 检查模板列表
curl http://localhost:3000/api/templates
```

---

## 手动部署

### 前置要求

- Node.js 20+
- npm 10+

### 构建步骤

```bash
# 1. 克隆项目
git clone <repository-url>
cd consent-form-risk-sonar

# 2. 安装依赖
npm ci

# 3. 配置环境变量
cp .env.example .env
# 编辑 .env 填入 API Key

# 4. 构建
npm run build

# 5. 启动服务
## API 服务
npm run serve

## CLI 工具
npm run dev -- analyze -i data/samples/high-risk-consent.txt -o report.md
```

---

## 环境变量配置

| 变量名 | 必填 | 说明 | 默认值 |
|--------|------|------|--------|
| `ANTHROPIC_API_KEY` | 是 | Anthropic API 密钥 | - |
| `PORT` | 否 | API 服务端口 | 3000 |
| `API_HOST` | 否 | API 监听地址 | 0.0.0.0 |
| `NODE_ENV` | 否 | 运行环境 | production |
| `LOG_LEVEL` | 否 | 日志级别 | info |

### .env.example

```bash
# API 配置
ANTHROPIC_API_KEY=sk-ant-xxxxx
PORT=3000
API_HOST=0.0.0.0
NODE_ENV=production

# 日志
LOG_LEVEL=info
```

---

## 健康检查

### API 健康检查端点

```bash
# 检查服务健康状态
curl http://localhost:3000/api/health

# 预期响应
{
  "status": "ok",
  "timestamp": "2026-03-22T00:00:00.000Z",
  "uptime": 3600
}
```

### Docker 健康检查

容器内置健康检查，自动检测服务状态：

```bash
# 查看容器健康状态
docker inspect --format='{{.State.Health.Status}}' consent-risk-sonar-api

# 查看健康检查日志
docker inspect --format='{{json .State.Health.Log}}' consent-risk-sonar-api
```

---

## 生产环境建议

### 1. 安全建议

- **不要**在 Dockerfile 或 docker-compose.yml 中硬编码 API Key
- 使用 Docker Secret 或环境变量注入敏感信息
- 限制容器的网络访问权限
- 定期更新基础镜像以获取安全补丁

### 2. 性能建议

- 使用 `--cpus` 和 `--memory` 限制容器资源
- 启用 Docker 日志大小限制

```bash
docker run -d \
  --memory="512m" \
  --cpus="1.0" \
  --log-opt max-size=10m \
  --log-opt max-file=3 \
  -p 3000:3000 \
  consent-risk-sonar:latest
```

### 3. 高可用部署

对于高可用场景，建议：

- 使用 Kubernetes 或 Docker Swarm
- 配置负载均衡器
- 使用持久化存储
- 设置自动重启策略

### 4. 监控建议

- 集成 Prometheus metrics (可选扩展)
- 配置日志聚合
- 设置告警规则

---

## 故障排除

### 容器启动失败

```bash
# 查看详细日志
docker logs consent-risk-sonar

# 进入容器调试
docker run -it --rm consent-risk-sonar:latest sh
```

### API 无法访问

```bash
# 检查端口占用
netstat -tlnp | grep 3000

# 检查防火墙
firewall-cmd --list-ports
```

### LLM 调用失败

1. 验证 `ANTHROPIC_API_KEY` 是否正确
2. 检查网络连接
3. 查看日志中的详细错误信息
