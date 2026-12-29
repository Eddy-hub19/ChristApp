# Показатели сервера для админ-панели

Бэкенд не имеет доступа к Docker и командам сервера. Их собирает скрипт на самом сервере и кладёт
в `metrics/host.json`; контейнер бэкенда видит эту папку только для чтения.

Установка на сервере (один раз, от root, после деплоя):

```sh
cp /root/ChristApp/scripts/host-metrics/christapp-metrics.{service,timer} /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now christapp-metrics.timer
systemctl start christapp-metrics.service && cat /root/ChristApp/metrics/host.json
```

Пока таймер не установлен, админка показывает «сборщик не отвечает», а остальные показатели берёт изнутри контейнера.

Откат: `systemctl disable --now christapp-metrics.timer && rm /etc/systemd/system/christapp-metrics.*`.
