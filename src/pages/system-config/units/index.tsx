import {
  PageContainer,
  type ProColumns,
  ProTable,
} from '@ant-design/pro-components';
import {
  Button,
  Col,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  message,
  Popconfirm,
  Row,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
} from 'antd';
import { useMemo, useState } from 'react';

type UnitRecord = {
  key: string;
  code: string;
  name: string;
  englishName: string;
  symbol: string;
  dimension: string;
  category: string;
  isBase: boolean;
  status: '启用' | '停用';
  remark?: string;
};

type ConversionRecord = {
  key: string;
  sourceCode: string;
  targetCode: string;
  factor: number;
  offset: number;
  remark?: string;
};

const initialUnits: UnitRecord[] = [
  {
    key: 'u1',
    code: 'UNIT-MASS-KG',
    name: '千克',
    englishName: 'kilogram',
    symbol: 'kg',
    dimension: '质量',
    category: '质量单位',
    isBase: true,
    status: '启用',
    remark: '质量基准单位',
  },
  {
    key: 'u2',
    code: 'UNIT-MASS-G',
    name: '克',
    englishName: 'gram',
    symbol: 'g',
    dimension: '质量',
    category: '质量单位',
    isBase: false,
    status: '启用',
  },
  {
    key: 'u3',
    code: 'UNIT-VOLUME-L',
    name: '升',
    englishName: 'liter',
    symbol: 'L',
    dimension: '体积',
    category: '体积单位',
    isBase: true,
    status: '启用',
  },
  {
    key: 'u4',
    code: 'UNIT-VOLUME-ML',
    name: '毫升',
    englishName: 'milliliter',
    symbol: 'mL',
    dimension: '体积',
    category: '体积单位',
    isBase: false,
    status: '启用',
  },
  {
    key: 'u5',
    code: 'UNIT-TEMP-C',
    name: '摄氏度',
    englishName: 'degree Celsius',
    symbol: '°C',
    dimension: '温度',
    category: '温度单位',
    isBase: true,
    status: '启用',
  },
  {
    key: 'u6',
    code: 'UNIT-TEMP-F',
    name: '华氏度',
    englishName: 'degree Fahrenheit',
    symbol: '°F',
    dimension: '温度',
    category: '温度单位',
    isBase: false,
    status: '启用',
  },
  {
    key: 'u7',
    code: 'UNIT-LENGTH-MM',
    name: '毫米',
    englishName: 'millimeter',
    symbol: 'mm',
    dimension: '长度',
    category: '长度单位',
    isBase: true,
    status: '停用',
  },
];

const initialConversions: ConversionRecord[] = [
  {
    key: 'c1',
    sourceCode: 'UNIT-MASS-KG',
    targetCode: 'UNIT-MASS-G',
    factor: 1000,
    offset: 0,
  },
  {
    key: 'c2',
    sourceCode: 'UNIT-VOLUME-L',
    targetCode: 'UNIT-VOLUME-ML',
    factor: 1000,
    offset: 0,
  },
  {
    key: 'c3',
    sourceCode: 'UNIT-TEMP-C',
    targetCode: 'UNIT-TEMP-F',
    factor: 1.8,
    offset: 32,
    remark: '温度换算',
  },
];

const UnitManagement = () => {
  const [units, setUnits] = useState(initialUnits);
  const [conversions, setConversions] = useState(initialConversions);
  const [editing, setEditing] = useState<UnitRecord>();
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [conversionDrawerUnit, setConversionDrawerUnit] =
    useState<UnitRecord>();
  const [conversionModalOpen, setConversionModalOpen] = useState(false);
  const [unitForm] = Form.useForm();
  const [conversionForm] = Form.useForm();
  const sourceCode = Form.useWatch('sourceCode', conversionForm);
  const [editingConversion, setEditingConversion] =
    useState<ConversionRecord>();
  const [messageApi, contextHolder] = message.useMessage();

  const relationRows = useMemo(() => {
    if (!conversionDrawerUnit) return [];
    return conversions.filter(
      (item) =>
        item.sourceCode === conversionDrawerUnit.code ||
        item.targetCode === conversionDrawerUnit.code,
    );
  }, [conversionDrawerUnit, conversions]);

  const saveUnit = async () => {
    const values = await unitForm.validateFields();
    if (values.isBase) {
      const anotherBase = units.some(
        (unit) =>
          unit.dimension === values.dimension &&
          unit.isBase &&
          unit.key !== editing?.key,
      );
      if (anotherBase) {
        messageApi.error('该计量维度已有基准单位，请先调整现有基准单位');
        return;
      }
    }
    if (editing) {
      setUnits((items) =>
        items.map((item) =>
          item.key === editing.key ? { ...item, ...values } : item,
        ),
      );
    } else {
      setUnits((items) => [
        { ...values, key: `u${Date.now()}`, status: '启用' },
        ...items,
      ]);
    }
    setUnitModalOpen(false);
    messageApi.success('计量单位已保存');
  };

  const openUnitModal = (record?: UnitRecord) => {
    setEditing(record);
    unitForm.setFieldsValue(record ?? { isBase: false });
    setUnitModalOpen(true);
  };

  const openConversionModal = () => {
    setEditingConversion(undefined);
    conversionForm.setFieldsValue({
      sourceCode: conversionDrawerUnit?.code,
      factor: 1,
      offset: 0,
    });
    setConversionModalOpen(true);
  };

  const editConversion = (record: ConversionRecord) => {
    setEditingConversion(record);
    conversionForm.setFieldsValue(record);
    setConversionModalOpen(true);
  };

  const saveConversion = async () => {
    const values = await conversionForm.validateFields();
    const source = units.find((unit) => unit.code === values.sourceCode);
    const target = units.find((unit) => unit.code === values.targetCode);
    if (!source || !target || source.dimension !== target.dimension) {
      messageApi.error('换算单位必须属于相同计量维度');
      return;
    }
    const existing = conversions.find(
      (item) =>
        item.sourceCode === source.code && item.targetCode === target.code,
    );
    if (existing) {
      setConversions((items) =>
        items.map((item) =>
          item.key === existing.key ? { ...item, ...values } : item,
        ),
      );
    } else {
      setConversions((items) => [
        { ...values, key: `c${Date.now()}` },
        ...items,
      ]);
    }
    setConversionModalOpen(false);
    messageApi.success('换算关系已保存');
  };

  const columns: ProColumns<UnitRecord>[] = [
    {
      title: '单位编码',
      dataIndex: 'code',
      width: 168,
      copyable: true,
      ellipsis: true,
    },
    {
      title: '单位名称',
      dataIndex: 'name',
      width: 110,
      render: (_, record) => (
        <Space>
          {record.name}
          {record.isBase && <Tag color="blue">基准单位</Tag>}
        </Space>
      ),
    },
    { title: '英文名称', dataIndex: 'englishName', width: 150, ellipsis: true },
    {
      title: '符号',
      dataIndex: 'symbol',
      width: 90,
      search: false,
      render: (_, record) => (
        <Typography.Text strong>{record.symbol}</Typography.Text>
      ),
    },
    {
      title: '计量维度',
      dataIndex: 'dimension',
      width: 100,
      valueType: 'select',
      valueEnum: { 质量: '质量', 体积: '体积', 温度: '温度', 长度: '长度' },
    },
    { title: '单位类别', dataIndex: 'category', width: 120, search: false },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      valueType: 'select',
      valueEnum: {
        启用: { text: '启用', status: 'Success' },
        停用: { text: '停用', status: 'Default' },
      },
    },
    {
      title: '操作',
      valueType: 'option',
      width: 210,
      fixed: 'right',
      render: (_, record) => [
        <a key="relations" onClick={() => setConversionDrawerUnit(record)}>
          换算关系
        </a>,
        <a key="edit" onClick={() => openUnitModal(record)}>
          编辑
        </a>,
        <a
          key="toggle"
          onClick={() =>
            setUnits((items) =>
              items.map((item) =>
                item.key === record.key
                  ? {
                      ...item,
                      status: item.status === '启用' ? '停用' : '启用',
                    }
                  : item,
              ),
            )
          }
        >
          {record.status === '启用' ? '停用' : '启用'}
        </a>,
        <Popconfirm
          key="delete"
          title="确认删除该计量单位？相关换算关系也会移除。"
          onConfirm={() => {
            setUnits((items) =>
              items.filter((item) => item.key !== record.key),
            );
            setConversions((items) =>
              items.filter(
                (item) =>
                  item.sourceCode !== record.code &&
                  item.targetCode !== record.code,
              ),
            );
            messageApi.success('计量单位已删除');
          }}
        >
          <a>删除</a>
        </Popconfirm>,
      ],
    },
  ];

  const unitOptions = units.filter(
    (unit) =>
      unit.status === '启用' &&
      unit.dimension === conversionDrawerUnit?.dimension,
  );

  return (
    <PageContainer
      title="计量单位管理"
      subTitle="维护 LIMS 检验数据使用的单位及换算关系"
    >
      {contextHolder}
      <ProTable<UnitRecord>
        rowKey="key"
        columns={columns}
        dataSource={units}
        search={{ labelWidth: 'auto' }}
        options={false}
        scroll={{ x: 1200 }}
        pagination={{ pageSize: 8, showSizeChanger: true }}
        toolBarRender={() => [
          <Button key="create" type="primary" onClick={() => openUnitModal()}>
            新增计量单位
          </Button>,
        ]}
      />

      <Modal
        title={editing ? '编辑计量单位' : '新增计量单位'}
        open={unitModalOpen}
        onCancel={() => setUnitModalOpen(false)}
        onOk={saveUnit}
        destroyOnHidden
        width={720}
      >
        <Form form={unitForm} layout="vertical" preserve={false}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="code"
                label="单位编码"
                rules={[
                  { required: true },
                  {
                    pattern: /^[A-Z0-9_-]+$/,
                    message: '请输入大写字母、数字、下划线或短横线',
                  },
                  {
                    validator: (_, value) =>
                      units.some(
                        (unit) =>
                          unit.code === value && unit.key !== editing?.key,
                      )
                        ? Promise.reject(new Error('单位编码已存在'))
                        : Promise.resolve(),
                  },
                ]}
              >
                <Input placeholder="如 UNIT-MASS-KG" disabled={!!editing} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="name"
                label="单位名称"
                rules={[{ required: true }]}
              >
                <Input placeholder="请输入中文名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="englishName" label="英文名称">
                <Input placeholder="请输入英文名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="symbol"
                label="单位符号"
                rules={[{ required: true }]}
              >
                <Input placeholder="如 kg、mL、°C" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="dimension"
                label="计量维度"
                rules={[{ required: true }]}
              >
                <Select
                  disabled={
                    !!editing &&
                    conversions.some(
                      (item) =>
                        item.sourceCode === editing.code ||
                        item.targetCode === editing.code,
                    )
                  }
                  options={[
                    '质量',
                    '体积',
                    '温度',
                    '长度',
                    '时间',
                    '压力',
                    '浓度',
                    '其他',
                  ].map((value) => ({ label: value, value }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="category"
                label="单位类别"
                rules={[{ required: true }]}
              >
                <Input placeholder="如质量单位" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="isBase" label="基准单位" valuePropName="checked">
                <Switch checkedChildren="是" unCheckedChildren="否" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="remark" label="备注">
                <Input.TextArea rows={2} maxLength={200} showCount />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Drawer
        title={`${conversionDrawerUnit?.name ?? ''}（${conversionDrawerUnit?.symbol ?? ''}）换算关系`}
        width={720}
        open={!!conversionDrawerUnit}
        onClose={() => setConversionDrawerUnit(undefined)}
        extra={
          <Button type="primary" onClick={openConversionModal}>
            新增换算关系
          </Button>
        }
      >
        {conversionDrawerUnit && (
          <Descriptions
            size="small"
            column={3}
            style={{ marginBottom: 20 }}
            items={[
              {
                key: 'dimension',
                label: '计量维度',
                children: conversionDrawerUnit.dimension,
              },
              {
                key: 'symbol',
                label: '单位符号',
                children: conversionDrawerUnit.symbol,
              },
              {
                key: 'base',
                label: '基准单位',
                children:
                  units.find(
                    (unit) =>
                      unit.dimension === conversionDrawerUnit.dimension &&
                      unit.isBase,
                  )?.name ?? '未设置',
              },
            ]}
          />
        )}
        <ProTable<ConversionRecord>
          rowKey="key"
          search={false}
          options={false}
          pagination={false}
          dataSource={relationRows}
          columns={[
            {
              title: '源单位',
              dataIndex: 'sourceCode',
              render: (_, record) =>
                units.find((unit) => unit.code === record.sourceCode)?.symbol ??
                record.sourceCode,
            },
            {
              title: '目标单位',
              dataIndex: 'targetCode',
              render: (_, record) =>
                units.find((unit) => unit.code === record.targetCode)?.symbol ??
                record.targetCode,
            },
            { title: '换算系数', dataIndex: 'factor' },
            { title: '偏移量', dataIndex: 'offset' },
            {
              title: '换算公式',
              render: (_, record) => (
                <Typography.Text code>
                  目标值 = 源值 × {record.factor} + {record.offset}
                </Typography.Text>
              ),
            },
            {
              title: '操作',
              valueType: 'option',
              render: (_, record) => [
                <a key="edit" onClick={() => editConversion(record)}>
                  编辑
                </a>,
                <Popconfirm
                  key="delete"
                  title="确认删除换算关系？"
                  onConfirm={() =>
                    setConversions((items) =>
                      items.filter((item) => item.key !== record.key),
                    )
                  }
                >
                  <a>删除</a>
                </Popconfirm>,
              ],
            },
          ]}
        />
        <Typography.Paragraph type="secondary" style={{ marginTop: 12 }}>
          示例：0 °C × 1.8 + 32 = 32 °F。换算关系只允许同一计量维度。
        </Typography.Paragraph>
      </Drawer>

      <Modal
        title={editingConversion ? '编辑换算关系' : '新增换算关系'}
        open={conversionModalOpen}
        onCancel={() => setConversionModalOpen(false)}
        onOk={saveConversion}
        destroyOnHidden
      >
        <Form form={conversionForm} layout="vertical" preserve={false}>
          <Form.Item
            name="sourceCode"
            label="源单位"
            rules={[{ required: true }]}
          >
            <Select
              disabled={!!editingConversion}
              options={unitOptions.map((unit) => ({
                label: `${unit.name}（${unit.symbol}）`,
                value: unit.code,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="targetCode"
            label="目标单位"
            rules={[{ required: true }]}
          >
            <Select
              disabled={!!editingConversion}
              options={unitOptions
                .filter((unit) => unit.code !== sourceCode)
                .map((unit) => ({
                  label: `${unit.name}（${unit.symbol}）`,
                  value: unit.code,
                }))}
            />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="factor"
                label="换算系数"
                rules={[
                  { required: true },
                  { type: 'number', min: 0, message: '换算系数必须大于 0' },
                  {
                    validator: (_, value) =>
                      value > 0
                        ? Promise.resolve()
                        : Promise.reject(new Error('换算系数必须大于 0')),
                  },
                ]}
              >
                <InputNumber min={0} precision={10} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="offset"
                label="偏移量"
                rules={[{ required: true }]}
              >
                <InputNumber precision={10} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="remark" label="备注">
            <Input />
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
};

export default UnitManagement;
