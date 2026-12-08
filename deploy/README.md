# Host the demo on a VPS

The app is a static site. Caddy serves prebuilt Brotli files over HTTPS, HTTP/2 and HTTP/3 with no Node process at runtime. Node 22 is only needed to build.

## First setup

Run these on the server as a user that can write to `/srv/gradthon`. Use your existing checkout if you have one.

```sh
sudo mkdir -p /srv/gradthon && sudo chown "$USER" /srv/gradthon
git clone -b local/cinematic-campus-tour https://github.com/ak-otabek/grad-journey /srv/gradthon/repo
sh /srv/gradthon/repo/deploy/update.sh
```

Replace the existing `gradthon.aimaher.com` block in `/etc/caddy/Caddyfile` with [the block in this folder](Caddyfile), then reload Caddy and stop the old Node preview service.

```sh
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Caddy must be able to read `/srv/gradthon/site`. If it runs as the `caddy` user, `chmod -R o+rX /srv/gradthon/site` is enough.

## Update after a push

```sh
sh /srv/gradthon/repo/deploy/update.sh
```

## Check it

```sh
curl -sI -H 'Accept-Encoding: br' https://gradthon.aimaher.com/assets/three.core.js
```

Expect `content-encoding: br` and `cache-control: public, max-age=86400`. The page itself should show `cache-control: no-cache`.

Presenter sync is off. To use it, run the Node preview (`npm --prefix app start -- --lan`) and open the page with `?presenter`.
