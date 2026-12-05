FROM mcr.microsoft.com/dotnet/sdk:10.0-noble AS build
WORKDIR /src
COPY global.json ./
COPY backend/EscalaEasy.Domain/ backend/EscalaEasy.Domain/
COPY backend/EscalaEasy.Application/ backend/EscalaEasy.Application/
COPY backend/EscalaEasy.Infrastructure/ backend/EscalaEasy.Infrastructure/
COPY backend/EscalaEasy.Api/ backend/EscalaEasy.Api/
COPY shared/ shared/
# Keep the apphost and native OR-Tools libraries: child workers use this executable.
RUN dotnet publish backend/EscalaEasy.Api/EscalaEasy.Api.csproj -c Release -o /out --self-contained false

FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble
USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl libgomp1 libstdc++6 \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /var/lib/escalaeasy/analytics \
    && chown -R app:app /var/lib/escalaeasy
WORKDIR /app
COPY --from=build --chown=app:app /out/ ./
ENV ASPNETCORE_HTTP_PORTS=8080 ASPNETCORE_ENVIRONMENT=Production
USER app
EXPOSE 8080
ENTRYPOINT ["dotnet", "EscalaEasy.Api.dll"]
