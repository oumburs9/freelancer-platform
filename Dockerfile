# Stage 1: Build Frontend
FROM node:18-alpine as frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ ./
RUN npx vite build

# Stage 2: Serve with Backend
FROM python:3.9-slim

WORKDIR /app

# Install backend dependencies
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
RUN pip install gunicorn

# Copy backend code
COPY backend/ ./

# Copy built frontend assets from Stage 1 to backend/static
# Flask expectations: static_url_path='' -> static folder
COPY --from=frontend-build /app/frontend/dist ./static

# Expose port (Internal container port)
EXPOSE 5000

# Environment variables
ENV PORT=5000
ENV FLASK_ENV=production

# Run command
CMD ["gunicorn", "-w", "4", "--bind", "0.0.0.0:5000", "app:app"]
