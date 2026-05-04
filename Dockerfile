FROM node:22-alpine
RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package*.json .npmrc ./
RUN npm install

COPY . .
RUN npx prisma generate
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
EXPOSE 3000

CMD sh -c "npx prisma db push && npm start"
