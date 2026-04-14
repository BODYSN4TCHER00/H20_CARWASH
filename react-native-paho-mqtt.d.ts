declare module 'react-native-paho-mqtt' {
  export interface ConnectOptions {
    userName?: string;
    password?: string;
    timeout?: number;
    keepAliveInterval?: number;
    useSSL?: boolean;
    cleanSession?: boolean;
    mqttVersion?: 3 | 4;
    onSuccess?: () => void;
    onFailure?: (response: { errorCode: number; errorMessage: string }) => void;
  }

  export interface Storage {
    setItem(key: string, item: string): void;
    getItem(key: string): string | null;
    removeItem(key: string): void;
    [key: string]: any;
  }

  export interface ClientOptions {
    uri: string;
    clientId: string;
    storage: Storage;
    host?: string;
    port?: number;
    path?: string;
    useSSL?: boolean;
    timeout?: number;
    keepAliveInterval?: number;
    cleanSession?: boolean;
    onSuccess?: () => void;
    onFailure?: (response: { errorCode: number; errorMessage: string }) => void;
  }

  export class Message {
    payloadString: string;
    destinationName: string;
    retained: boolean;
    qos: number;
    duplicate: boolean;
  }

  export class Client {
    constructor(options: ClientOptions);
    connect(options?: ConnectOptions): Promise<void>;
    disconnect(): Promise<void>;
    subscribe(topic: string, options?: { qos?: 0 | 1 | 2; timeout?: number }): Promise<void>;
    unsubscribe(topic: string): void;
    send(topic: string, payload: string, qos?: number, retained?: boolean): void;
    on(event: 'connectionLost', cb: (response: { errorCode: number; errorMessage: string }) => void): void;
    on(event: 'messageReceived', cb: (message: Message) => void): void;
    on(event: 'connected', cb: () => void): void;
  }
}